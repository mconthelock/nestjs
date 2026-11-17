# Stage 1: Build
FROM node:24-bookworm@sha256:e7add2a490bb17d97b485b8641bd88455fff7839ade0f5eba493c3508124d413 AS builder
WORKDIR /app

ENV DEBIAN_FRONTEND=noninteractive
RUN printf 'Acquire::Retries "5";\nAcquire::https::Verify-Peer "false";\nAcquire::https::Verify-Host "false";\n' > /etc/apt/apt.conf.d/80retries \
    && sed -i 's#http://#https://#' /etc/apt/sources.list.d/debian.sources

# node:24-bookworm มี python3, make, g++, curl, ca-certificates มาให้แล้ว ลงเพิ่มแค่ unixodbc-dev สำหรับ build native addon odbc
RUN apt-get update && apt-get install -y --no-install-recommends \
    unixodbc-dev \
    && rm -rf /var/lib/apt/lists/*

# ปิด SSL Verify สำหรับ npm / node-gyp (เพื่อให้ผ่าน Firewall องค์กรได้ไม่ค้าง) และข้ามการโหลด Playwright
ENV NODE_TLS_REJECT_UNAUTHORIZED=0 \
    npm_config_strict_ssl=false \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

COPY package*.json ./
# ใช้ --ignore-scripts เพื่อข้าม postinstall (playwright) และ ibm_db แล้วค่อยสั่ง rebuild เฉพาะ odbc ที่ใช้งานจริง
RUN npm install --legacy-peer-deps --ignore-scripts --no-audit --no-fund --loglevel=info \
    && npm rebuild odbc --foreground-scripts
COPY . .
RUN npm run build

# Stage 2: Production (ใช้ node:24-bookworm มี runtime ครบถ้วน)
FROM node:24-bookworm@sha256:e7add2a490bb17d97b485b8641bd88455fff7839ade0f5eba493c3508124d413 AS production
WORKDIR /app

ENV DEBIAN_FRONTEND=noninteractive
RUN printf 'Acquire::Retries "5";\nAcquire::https::Verify-Peer "false";\nAcquire::https::Verify-Host "false";\n' > /etc/apt/apt.conf.d/80retries \
    && sed -i 's#http://#https://#' /etc/apt/sources.list.d/debian.sources

# ติดตั้ง unixodbc และ IBM i Access ODBC driver (สำหรับเชื่อมต่อ AS400 ด้วยชื่อ "iSeries Access ODBC Driver")
ARG IACCESS_VERSION=1.1.0.29-1.0
RUN curl -fsSLk -o /tmp/ibm-iaccess.deb "https://public.dhe.ibm.com/software/ibmi/products/odbc/debs/dists/1.1.0/main/binary-amd64/ibm-iaccess-${IACCESS_VERSION}.amd64.deb" \
    && apt-get update \
    && ACCEPT_EULA=Y apt-get install -y --no-install-recommends unixodbc /tmp/ibm-iaccess.deb \
    && rm -rf /var/lib/apt/lists/* /tmp/ibm-iaccess.deb \
    && printf '\n[iSeries Access ODBC Driver]\nDescription=IBM i Access ODBC Driver\nDriver=/opt/ibm/iaccess/lib64/libcwbodbc.so\nSetup=/opt/ibm/iaccess/lib64/libcwbodbcs.so\nThreading=2\nDontDLClose=1\nUsageCount=1\n' >> /etc/odbcinst.ini

# ติดตั้ง Chromium และฟอนต์ไทยผ่าน apt สำหรับใช้งานกับ Playwright (สร้าง PDF)
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-thai-tlwg \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
# ก๊อปปี้ node_modules ที่คอมไพล์ C++ addon (odbc) เสร็จแล้วจาก Stage 1 มาเลย ใช้เวลาไม่ถึง 2 วินาที ไม่ต้องต่อเน็ตซ้ำ
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY --from=builder /app/ignored-endpoints.txt ./ignored-endpoints.txt

# กำหนด Environment
ENV NODE_ENV=production \
    PORT=3000 \
    PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium

EXPOSE 3000
CMD ["node", "dist/src/main.js"]
