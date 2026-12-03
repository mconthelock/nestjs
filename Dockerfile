# Stage 1: Build Native Addon (odbc) แบบ Offline 100%
FROM node:24-bookworm@sha256:e7add2a490bb17d97b485b8641bd88455fff7839ade0f5eba493c3508124d413 AS builder
WORKDIR /app

ENV DEBIAN_FRONTEND=noninteractive
RUN printf 'Acquire::Retries "5";\nAcquire::https::Verify-Peer "false";\nAcquire::https::Verify-Host "false";\n' > /etc/apt/apt.conf.d/80retries \
    && sed -i 's#http://#https://#' /etc/apt/sources.list.d/debian.sources

# ใช้ Layer unixodbc-dev ที่ CACHED อยู่แล้วในเครื่อง Server
RUN apt-get update && apt-get install -y --no-install-recommends \
    unixodbc-dev \
    && rm -rf /var/lib/apt/lists/*

# คอมไพล์ odbc.node สำหรับ Linux x64 ด้วย g++ โดยตรงจาก Header ในเครื่อง (ไม่ต้องต่อเน็ตไปโหลดจาก GitHub/nodejs.org)
COPY node_modules/node-addon-api ./node_modules/node-addon-api
COPY node_modules/odbc ./node_modules/odbc
RUN mkdir -p node_modules/odbc/lib/bindings/napi-v8 \
    && g++ -shared -fPIC -O2 -g \
        -Wall -Wextra -Wno-unused-parameter \
        -DNAPI_DISABLE_CPP_EXCEPTIONS -DNAPI_VERSION=8 -DBUILDING_NODE_EXTENSION \
        -I/usr/local/include/node \
        -Inode_modules/odbc/node_modules/node-addon-api \
        -Inode_modules/node-addon-api \
        node_modules/odbc/src/odbc.cpp \
        node_modules/odbc/src/odbc_connection.cpp \
        node_modules/odbc/src/odbc_statement.cpp \
        node_modules/odbc/src/odbc_cursor.cpp \
        -lodbc \
        -o node_modules/odbc/lib/bindings/napi-v8/odbc.node

# Stage 2: Production (ใช้ node:24-bookworm มี runtime ครบถ้วน)
FROM node:24-bookworm@sha256:e7add2a490bb17d97b485b8641bd88455fff7839ade0f5eba493c3508124d413 AS production
WORKDIR /app

ENV DEBIAN_FRONTEND=noninteractive
RUN printf 'Acquire::Retries "5";\nAcquire::https::Verify-Peer "false";\nAcquire::https::Verify-Host "false";\n' > /etc/apt/apt.conf.d/80retries \
    && sed -i 's#http://#https://#' /etc/apt/sources.list.d/debian.sources

# ใช้ Layer unixodbc และ IBM i Access ODBC driver ที่ CACHED อยู่แล้วในเครื่อง Server
ARG IACCESS_VERSION=1.1.0.29-1.0
RUN curl -fsSLk -o /tmp/ibm-iaccess.deb "https://public.dhe.ibm.com/software/ibmi/products/odbc/debs/dists/1.1.0/main/binary-amd64/ibm-iaccess-${IACCESS_VERSION}.amd64.deb" \
    && apt-get update \
    && ACCEPT_EULA=Y apt-get install -y --no-install-recommends unixodbc /tmp/ibm-iaccess.deb \
    && rm -rf /var/lib/apt/lists/* /tmp/ibm-iaccess.deb \
    && printf '\n[iSeries Access ODBC Driver]\nDescription=IBM i Access ODBC Driver\nDriver=/opt/ibm/iaccess/lib64/libcwbodbc.so\nSetup=/opt/ibm/iaccess/lib64/libcwbodbcs.so\nThreading=2\nDontDLClose=1\nUsageCount=1\n' >> /etc/odbcinst.ini

COPY package*.json ./
COPY node_modules ./node_modules
COPY --from=builder /app/node_modules/odbc/lib/bindings/napi-v8/odbc.node ./node_modules/odbc/lib/bindings/napi-v8/odbc.node
COPY dist ./dist
COPY public ./public
COPY ignored-endpoints.txt ./ignored-endpoints.txt

# กำหนด Environment
ENV NODE_ENV=production \
    PORT=3000

EXPOSE 3000
CMD ["node", "dist/src/main.js"]
