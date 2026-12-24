import java.util.Properties

plugins {
    id("com.android.application")
}

val keystoreProps = Properties()
val keystorePropsFile = rootProject.file("keystore.properties")
if (keystorePropsFile.exists()) {
    keystorePropsFile.inputStream().use { keystoreProps.load(it) }
}

android {
    namespace = "com.ankarranjan.flappybird"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.ankarranjan.flappybird"
        minSdk = 24
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }

    signingConfigs {
        create("release") {
            if (keystorePropsFile.exists()) {
                storeFile = file(keystoreProps.getProperty("storeFile", "upload-key.jks"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            if (keystorePropsFile.exists()) {
                signingConfig = signingConfigs.getByName("release")
            }
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // Game ki files repo root me hain (index.html, game.js, Logo.jpeg) — wahi source of truth.
    // Build ke time generated folder me copy hongi, source me duplicate nahi rakha.
    sourceSets {
        getByName("main") {
            assets.srcDirs(layout.buildDirectory.dir("generated/webAssets").get().asFile)
        }
    }
}

val syncWebAssets = tasks.register<Copy>("syncWebAssets") {
    from(rootProject.projectDir.parentFile) {
        include("index.html", "game.js", "Logo.jpeg")
    }
    into(layout.buildDirectory.dir("generated/webAssets"))
}

val copyApks = tasks.register<Copy>("copyApks") {
    dependsOn("assembleDebug", "assembleRelease")
    from(layout.buildDirectory.dir("outputs/apk/debug"))
    from(layout.buildDirectory.dir("outputs/apk/release"))
    include("*.apk")
    into(rootProject.file("apks"))
    rename { fileName ->
        if (fileName.contains("release")) "flappybird-release.apk" else "flappybird-debug.apk"
    }
}

tasks.named("preBuild") {
    dependsOn(syncWebAssets)
}
