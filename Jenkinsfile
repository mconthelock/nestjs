pipeline {
    agent any

    tools {
        nodejs 'node'
    }

    environment {
        GIT_SSL_NO_VERIFY = 'true'
        BASE_APP_NAME = 'amecapi'
        STACK_NAME    = 'apps'
        ENV_BASE_PATH = '/var/amecweb/file/env/api'
    }

    stages {
        stage('Setup Environment') {
            steps {
                script {
                    if (env.BRANCH_NAME == 'develop') {
                        env.REMOTE_HOST = 'amecwebtest'
                        env.NODE_ENV = 'development'
                        env.DEPLOY_ENV = 'development'
                        env.ENV_DIR = "${ENV_BASE_PATH}/development.env"

                        echo ">>> MR merged → develop → DEPLOY DEVELOPMENT"
                    } else if (env.BRANCH_NAME == 'main') {
                        env.REMOTE_HOST = 'amecweb1, amecweb2'
                        env.NODE_ENV = 'development'
                        env.DEPLOY_ENV = 'production'
                        env.ENV_DIR = "${ENV_BASE_PATH}/production.env"

                        echo ">>> MR merged → main → DEPLOY PRODUCTION"

                    }  else if (env.BRANCH_NAME == 'swarm') {
                        env.DEPLOY_ENV = 'swarm'
                        env.SERVICE_NAME = "${BASE_APP_NAME}"
                        env.APP_ENV     = "production"
                        env.REPLICAS     = "2"
                        env.ENV_DIR = "${ENV_BASE_PATH}/swarm.env"
                        env.IMAGE_NAME = "${env.SERVICE_NAME}"
                        env.IMAGE_TAG  = "build-${env.BUILD_NUMBER}"
                        echo ">>> MR merged → swarm → DEPLOY PRODUCTION"
                    } else {
                        error "❌ Branch ${env.BRANCH_NAME} is not deployable"
                    }
                }
            }
        }

        stage('Checkout') {
            steps {
                script {
                    env.START_TIME_CHECKOUT = System.currentTimeMillis()
                    echo "⏱️ [START] Checkout : ${new Date().format('yyyy-MM-dd HH:mm:ss')}"
                }

                // ================== โค้ดเดิมของคุณ ==================
                checkout scm
                // =================================================

                script {
                    def duration = (System.currentTimeMillis() - env.START_TIME_CHECKOUT.toLong()) / 1000
                    echo "✅ [END] Checkout ใช้เวลาทั้งหมด: ${duration} วินาที"
                }
            }
        }

        stage('Check package.json Changes') {
            when { expression { env.DEPLOY_ENV != 'swarm' }}
            steps {
                script {
                    env.START_TIME_CHANGE = System.currentTimeMillis()
                    echo "⏱️ [START] Check package.json Changes : ${new Date().format('yyyy-MM-dd HH:mm:ss')}"

                    // 1. กำหนดชื่อไฟล์ Hash ตาม Environment ที่กำลังจะ Deploy
                    def hashFileName = ".package_hash_${env.DEPLOY_ENV}"

                    // 2. คำนวณ Hash ของ package.json ตัวปัจจุบันที่เพิ่ง Checkout มา
                    def currentHash = sh(script: "md5sum package.json | cut -d' ' -f1", returnStdout: true).trim()

                    // 3. ตรวจสอบสถานะการเปลี่ยนแปลง
                    if (fileExists(hashFileName)) {
                        def oldHash = readFile(hashFileName).trim()
                        if (currentHash != oldHash) {
                            env.PACKAGE_STATUS = "CHANGED"
                        } else {
                            env.PACKAGE_STATUS = "UNCHANGED"
                        }
                    } else {
                        env.PACKAGE_STATUS = "NEW"
                    }

                    if (env.PACKAGE_STATUS == "CHANGED" || env.PACKAGE_STATUS == "NEW") {
                        echo "⚠️  WARNING: package.json has changed!"
                        echo "⚠️  You need to run: npm install manually"
                        mail (
                            to: 'sutthipongt@MitsubishiElevatorAsia.co.th',
                            subject: "WARNING: package.json has changed! You need to run: npm install manually (${env.DEPLOY_ENV})",
                            from: 'jenkins-notify@MitsubishiElevatorAsia.co.th',
                            body: """
                                Dear Team,
                                The package.json file has changed in the latest deployment to '${env.DEPLOY_ENV}' environment. Please run 'npm install' in the target directory to ensure all dependencies are up to date.
                                -------------------------------------------
                                How to procedure:
                                1. Map Network Drive to target directory on ${REMOTE_HOST}
                                2. Open Command Prompt or PowerShell and CD to api/
                                3. run: npm install
                                4. Remote Desktop at ${REMOTE_HOST}
                                5. Open Terminal and run: pm2 reload api
                                -------------------------------------------
                            """
                        )
                    }else {
                        echo "✅ package.json has not changed."
                    }

                    // 4. เมื่อ Deploy เสร็จแล้ว ค่อยบันทึก Hash ปัจจุบันทับลงไป
                    writeFile(file: hashFileName, text: currentHash)

                    def duration = (System.currentTimeMillis() - env.START_TIME_CHANGE.toLong()) / 1000
                    echo "✅ [END] Check package.json Changes ใช้เวลาทั้งหมด: ${duration} วินาที"
                }
            }
        }

        stage('Install & Build') {
            when { expression { env.DEPLOY_ENV != 'swarm' }}
            steps {
                script {
                    env.START_TIME_BUILD = System.currentTimeMillis()
                    echo "⏱️ [START] Install & Build : ${new Date().format('yyyy-MM-dd HH:mm:ss')}"
                }
                // Add missing dependencies installation for build process
                // sh 'apt-get update && apt-get install -y python3 make g++'
                sh '''
                    cp ${ENV_DIR} .env
                    NODE_ENV=development
                    if [ "${PACKAGE_STATUS}" = "CHANGED" ] || [ "${PACKAGE_STATUS}" = "NEW" ] || [ ! -x "node_modules/.bin/nest" ]; then
                        npm install --ignore-scripts
                    else
                        echo "✅ package.json unchanged, skip npm install"
                    fi
                    npm run build
                '''
                sh "tar --exclude='*.d.ts' --exclude='*.js.map' -cf dist.tar dist/ public/ocr/templates/"
                script {
                    def duration = (System.currentTimeMillis() - env.START_TIME_BUILD.toLong()) / 1000
                    echo "✅ [END] Install & Build ใช้เวลาทั้งหมด: ${duration} วินาที"
                }
            }
        }

        stage('Restart Application on Development Server') {
            when { expression { env.DEPLOY_ENV == 'development' }}
            steps {
                script {
                    env.START_TIME_BUILD = System.currentTimeMillis()
                    echo "⏱️ [START] Restart Application : ${new Date().format('yyyy-MM-dd HH:mm:ss')}"

                    sshagent(credentials: ['ssh-amecwebtest1']) {
                        sh "scp -o StrictHostKeyChecking=no dist.tar package.json package-lock.json ignored-endpoints.txt oxfile.toml .env Administrator@amecwebtest1:D:/wwwroot/api/"

                        if (env.PACKAGE_STATUS == "CHANGED" || env.PACKAGE_STATUS == "NEW") {
                            sh """
                                ssh -o StrictHostKeyChecking=no Administrator@amecwebtest1 << 'EOF'
                                powershell -Command "
                                \$ErrorActionPreference = 'Stop'

                                # 2. เพิ่ม PATH ให้ครอบคลุมตำแหน่งที่ติดตั้ง oxmgr (เช่น .cargo/bin, npm)
                                \$env:PATH += ';C:\\Users\\Administrator\\.cargo\\bin;C:\\Program Files\\oxmgr;C:\\ProgramData\\chocolatey\\bin;' + [System.Environment]::GetEnvironmentVariable('PATH', 'User')

                                cd D:\\wwwroot\\api
                                # 3. แตกไฟล์
                                tar -xf dist.tar
                                Remove-Item -Path dist.tar -Force
                                Write-Host '🎉 [1/3] Extracting files สำเร็จ!'

                                # 4. ตรวจสอบว่า oxmgr ใช้งานได้หรือไม่
                                if (-not (Get-Command oxmgr -ErrorAction SilentlyContinue)) {
                                    Write-Error '❌ ไม่พบคำสั่ง oxmgr ใน PATH กรุณาตรวจสอบตำแหน่งติดตั้งบนเซิร์ฟเวอร์'
                                    exit 1
                                }

                                # 5. Apply config และ Restart
                                Write-Host '🔄 [2/3] กำลัง Restart oxmgr...'
                                oxmgr apply oxfile.toml
                                oxmgr restart api

                                # 6. ตรวจสอบสถานะหลัง Restart
                                Write-Host '📋 [3/3] สถานะ Service ปัจจุบัน:'
                                oxmgr list
                                Write-Host '🎯 สำเร็จเรียบร้อย!'
                                "
                                EOF
                            """
                            sh "rm -f dist.tar"

                            echo "================================================"
                            echo "⚠️  WARNING: package.json has changed!, Please install dependencies manually on ${REMOTE_HOST}"
                            echo "Skipping automatic OXMGR reload..."
                            echo "================================================"
                        } else {
                            sh '''\
                                |ssh -o StrictHostKeyChecking=no Administrator@amecwebtest1 "powershell -NoProfile -Command -" << 'EOF'
                                |$ErrorActionPreference = 'Stop'
                                |$startTime = Get-Date
                                |$env:NODE_ENV = 'development'
                                |Set-Location D:/wwwroot/api
                                |
                                |tar -xf dist.tar
                                |if ($LASTEXITCODE -ne 0) {
                                |    Write-Host "❌ tar extract failed (exit code: $LASTEXITCODE)"
                                |    exit $LASTEXITCODE
                                |}
                                |Remove-Item -Path dist.tar -Force
                                |$endTime = Get-Date
                                |$duration = ($endTime - $startTime).TotalSeconds
                                |Write-Host '🎉 [END] Extracting files สำเร็จ! ใช้เวลาทั้งหมด:' $duration 'วินาที'
                                |
                                |$startTimeOxmgr = Get-Date
                                |oxmgr apply oxfile.toml
                                |if ($LASTEXITCODE -ne 0) {
                                |    Write-Host "❌ oxmgr apply failed (exit code: $LASTEXITCODE)"
                                |    exit $LASTEXITCODE
                                |}
                                |
                                |oxmgr stop api
                                |if ($LASTEXITCODE -ne 0) {
                                |    Write-Host "❌ oxmgr stop failed (exit code: $LASTEXITCODE)"
                                |    exit $LASTEXITCODE
                                |}
                                |
                                |$orphanPids = @(Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
                                |foreach ($p in $orphanPids) {
                                |    if (-not $p) { continue }
                                |    $proc = Get-Process -Id $p -ErrorAction SilentlyContinue
                                |    if ($proc -and $proc.ProcessName -eq 'node') {
                                |        Write-Host "⚠️ Killing orphaned node.exe (PID: $p) still holding port 3001"
                                |        Stop-Process -Id $p -Force
                                |    }
                                |}
                                |
                                |oxmgr restart api
                                |if ($LASTEXITCODE -ne 0) {
                                |    Write-Host "❌ oxmgr restart failed (exit code: $LASTEXITCODE)"
                                |    exit $LASTEXITCODE
                                |}
                                |
                                |Start-Sleep -Seconds 2
                                |oxmgr status api
                                |
                                |$endTimeOxmgr = Get-Date
                                |$durationOxmgr = ($endTimeOxmgr - $startTimeOxmgr).TotalSeconds
                                |Write-Host '🎯 [END] Oxmgr restart สำเร็จ! ใช้เวลาทั้งหมด:' $durationOxmgr 'วินาที'
                                |EOF
                            '''.stripMargin()
                        }
                        sh "rm -f dist.tar"
                    }


                    def duration = (System.currentTimeMillis() - env.START_TIME_BUILD.toLong()) / 1000
                    echo "✅ [END] Restart Application ใช้เวลาทั้งหมด: ${duration} วินาที"
                }
            }
        }

        stage('Restart Application on Production Servers') {
            when { expression { env.DEPLOY_ENV == 'production'} }
            steps {
                script {
                    env.START_TIME_RESTART = System.currentTimeMillis()
                    echo "⏱️ [START] Restart Application : ${new Date().format('yyyy-MM-dd HH:mm:ss')}"

                    // ==================== Restart Application on AMECWEB1 ==================== //
                    sshagent(credentials: ['ssh-amecweb1']) {
                        sh "scp -o StrictHostKeyChecking=no dist.tar package.json package-lock.json ignored-endpoints.txt ecosystem.config.js .env Administrator@amecweb1:D:/wwwroot/api/"

                        if (env.PACKAGE_STATUS == "CHANGED" || env.PACKAGE_STATUS == "NEW") {
                            sh """
                                ssh -o StrictHostKeyChecking=no Administrator@amecweb1 << 'EOF'
                                powershell "
                                \$startTime = Get-Date
                                \$env:NODE_ENV='development'
                                cd D:\\wwwroot\\api
                                tar -xf dist.tar
                                Remove-Item -Path dist.tar -Force
                                \$endTime = Get-Date
                                \$duration = (\$endTime - \$startTime).TotalSeconds
                                Write-Host '✅ [END] Extracting files สำเร็จ! ใช้เวลาทั้งหมด:' \$duration 'วินาที'
                                "
                                EOF
                            """

                            echo "================================================"
                            echo "⚠️  WARNING: package.json has changed!, Please install dependencies manually on ${REMOTE_HOST}"
                            echo "Skipping automatic PM2 reload..."
                            echo "================================================"
                        } else {
                            sh """
                                ssh -o StrictHostKeyChecking=no Administrator@amecweb1 << 'EOF'
                                powershell "
                                \$startTime = Get-Date
                                \$env:NODE_ENV='development'
                                cd D:\\wwwroot\\api
                                tar -xf dist.tar
                                Remove-Item -Path dist.tar -Force
                                \$endTime = Get-Date
                                \$duration = (\$endTime - \$startTime).TotalSeconds
                                Write-Host '🎉 [END] Extracting files สำเร็จ! ใช้เวลาทั้งหมด:' \$duration 'วินาที'


                                \$startTimePm2 = Get-Date
                                pm2 reload api
                                \$endTimePm2 = Get-Date
                                \$durationPm2 = (\$endTimePm2 - \$startTimePm2).TotalSeconds
                                Write-Host '🎯 [END] PM2 reload สำเร็จ! ใช้เวลาทั้งหมด:' \$durationPm2 'วินาที'
                                "
                                EOF
                            """
                        }
                    }

                    // ==================== Restart Application on AMECWEB2 ==================== //
                    sshagent(credentials: ['ssh-amecweb2']) {
                        sh "scp -o StrictHostKeyChecking=no dist.tar package.json package-lock.json ignored-endpoints.txt ecosystem.config.js .env Administrator@amecweb2:D:/wwwroot/api/"

                        if (env.PACKAGE_STATUS == "CHANGED" || env.PACKAGE_STATUS == "NEW") {
                            sh """
                                ssh -o StrictHostKeyChecking=no Administrator@amecweb2 << 'EOF'
                                powershell "
                                \$startTime = Get-Date
                                \$env:NODE_ENV='development'
                                cd D:\\wwwroot\\api
                                tar -xf dist.tar
                                Remove-Item -Path dist.tar -Force
                                \$endTime = Get-Date
                                \$duration = (\$endTime - \$startTime).TotalSeconds
                                Write-Host '✅ [END] Extracting files สำเร็จ! ใช้เวลาทั้งหมด:' \$duration 'วินาที'
                                "
                                EOF
                            """

                            echo "================================================"
                            echo "⚠️  WARNING: package.json has changed!, Please install dependencies manually on ${REMOTE_HOST}"
                            echo "Skipping automatic PM2 reload..."
                            echo "================================================"
                        } else {
                            sh """
                                ssh -o StrictHostKeyChecking=no Administrator@amecweb2 << 'EOF'
                                powershell "
                                \$startTime = Get-Date
                                \$env:NODE_ENV='development'
                                cd D:\\wwwroot\\api
                                tar -xf dist.tar
                                Remove-Item -Path dist.tar -Force
                                \$endTime = Get-Date
                                \$duration = (\$endTime - \$startTime).TotalSeconds
                                Write-Host '🎉 [END] Extracting files สำเร็จ! ใช้เวลาทั้งหมด:' \$duration 'วินาที'


                                \$startTimePm2 = Get-Date
                                pm2 reload api
                                \$endTimePm2 = Get-Date
                                \$durationPm2 = (\$endTimePm2 - \$startTimePm2).TotalSeconds
                                Write-Host '🎯 [END] PM2 reload สำเร็จ! ใช้เวลาทั้งหมด:' \$durationPm2 'วินาที'
                                "
                                EOF
                            """
                        }
                        sh "rm -f dist.tar"
                    }

                    def duration = (System.currentTimeMillis() - env.START_TIME_RESTART.toLong()) / 1000
                    echo "✅ [END] Restart Application ใช้เวลาทั้งหมด: ${duration} วินาที"
                }
            }
        }

        stage('Build Docker Image') {
            when { expression { env.DEPLOY_ENV == 'swarm' }}
            steps {
                sh '''
                    cp ${ENV_DIR} .env
                    if [ ! -x "node_modules/.bin/nest" ]; then
                        for dir in /var/jenkins_home/workspace/API_main /var/jenkins_home/workspace/API_develop /var/jenkins_home/workspace/*; do
                            if [ -d "$dir/node_modules" ] && [ "$dir" != "$PWD" ] && [ -x "$dir/node_modules/.bin/nest" ]; then
                                echo "♻️ Copying existing node_modules from $dir ..."
                                cp -a "$dir/node_modules" ./node_modules
                                break
                            fi
                        done
                    fi

                    if [ ! -x "node_modules/.bin/nest" ]; then
                        echo "⚠️ No existing node_modules found in sibling workspaces, running npm install..."
                        npm install --legacy-peer-deps --ignore-scripts --prefer-offline --no-audit --no-fund
                    else
                        echo "✅ Using existing node_modules in workspace (offline mode)"
                    fi

                    npm run build
                '''
                sh "docker build --progress=plain -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest ."
            }
        }

        stage('Deploy to Docker Swarm') {
            when { expression { env.DEPLOY_ENV == 'swarm' }}
            steps {
                // แปลงชื่อ Service แล้วสั่ง Deploy (Docker Swarm จะอ่านค่าจากไฟล์ .env ใน Workspace เข้าไปใน Service ด้วย)
                sh """
                    cp ${ENV_DIR} .env
                    sed "s/SERVICE_NAME_PLACEHOLDER/${SERVICE_NAME}/g" docker-compose.yml > docker-compose.deploy.yml
                    docker stack deploy -c docker-compose.deploy.yml ${STACK_NAME} --with-registry-auth --resolve-image=never
                """
            }
        }

        stage('Verify Rollout & Cleanup') {
            when { expression { env.DEPLOY_ENV == 'swarm' }}
            steps {
                sh "docker service ps ${STACK_NAME}_${SERVICE_NAME} --no-trunc"
                sh "docker image prune -f"
                sh "rm -f .env docker-compose.deploy.yml"
            }
        }
    }
    post {
        always {
            script {
                // 1. หาชื่อคนสั่ง Build (ดึงจาก Build Causes)
                def buildCauses = currentBuild.getBuildCauses()
                def buildUser = ""
                for (cause in buildCauses) {
                    if (cause.shortDescription.contains('Started by user')) {
                        buildUser = cause.shortDescription.replace('Started by user ', '')
                    }else{
                        buildUser = cause.shortDescription.replace('Started by GitLab push by ', '')
                    }
                }

                // 2. จัดการเรื่องเวลา (แปลงจาก milliseconds เป็นวันที่ที่อ่านออก)
                def startTime = new Date(currentBuild.startTimeInMillis).format("dd/MM/yyyy HH:mm:ss", TimeZone.getTimeZone('Asia/Bangkok'))
                def endTime = new Date().format("dd/MM/yyyy HH:mm:ss", TimeZone.getTimeZone('Asia/Bangkok'))

                mail (
                    to: 'sec_wsd@MitsubishiElevatorAsia.co.th',
                    subject: "Build ${currentBuild.currentResult}: ${env.JOB_NAME} [#${env.BUILD_NUMBER}]",
                    from: 'jenkins-notify@MitsubishiElevatorAsia.co.th',
                    body: """
                        ข้อมูลการ Build เบื้องต้น:
                        -------------------------------------------
                        ผลการทำงาน: ${currentBuild.currentResult}
                        ผู้ดำเนินการ: ${buildUser}
                        เวลาที่เริ่ม: ${startTime}
                        เวลาที่เสร็จ: ${endTime}
                        ระยะเวลาทั้งหมด: ${currentBuild.durationString.replace(' and counting', '')}

                        รายละเอียดสภาพแวดล้อม:
                        -------------------------------------------
                        Environment: ${env.DEPLOY_ENV}

                        สามารถตรวจสอบ Log อย่างละเอียดได้ที่:
                        ${env.BUILD_URL}console
                        -------------------------------------------
                    """
                )
            }
        }
    }
}
