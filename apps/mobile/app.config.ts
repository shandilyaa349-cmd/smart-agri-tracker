import type { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Farmer-to-World (working title — final brand pending owner approval).
 * Android package ID is a placeholder pending owner approval before Play Console creation.
 *
 * Security & Play Policy notes:
 * - Minimal Android permissions ONLY: INTERNET, ACCESS_NETWORK_STATE.
 * - No contacts, SMS, call logs, background location, camera, microphone, or broad storage permissions.
 * - Targets Android API 36 (compileSdk 36, targetSdk 36, minSdk 24) with buildTools 36.0.0.
 * - useLegacyPackaging: false ensures uncompressed, 16 KB aligned native libraries in APK/AAB.
 * - Release builds never silently fall back to localhost or private IPs.
 */

const WORKING_APP_NAME = process.env.EXPO_PUBLIC_APP_NAME || 'Farmer-to-World';
const ANDROID_PACKAGE =
  process.env.EXPO_PUBLIC_ANDROID_PACKAGE || 'com.farmertoworld.marketplace';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: WORKING_APP_NAME,
  slug: 'farmer-to-world',
  scheme: 'farmertoworld',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/icon.png',
  ios: {
    supportsTablet: true,
    bundleIdentifier: ANDROID_PACKAGE,
    buildNumber: '1',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: ANDROID_PACKAGE,
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundImage: './assets/adaptive-icon-background.png',
      backgroundColor: '#135B45',
    },
    permissions: [
      'android.permission.INTERNET',
      'android.permission.ACCESS_NETWORK_STATE',
    ],
    blockedPermissions: [
      'android.permission.READ_CONTACTS',
      'android.permission.WRITE_CONTACTS',
      'android.permission.READ_SMS',
      'android.permission.RECEIVE_SMS',
      'android.permission.SEND_SMS',
      'android.permission.READ_CALL_LOG',
      'android.permission.WRITE_CALL_LOG',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO',
      'android.permission.READ_MEDIA_AUDIO',
      'android.permission.CAMERA',
      'android.permission.RECORD_AUDIO',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.ACCESS_WIFI_STATE',
    ],
    allowBackup: false,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-secure-store',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 160,
        resizeMode: 'contain',
        backgroundColor: '#F5F7F2',
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          compileSdkVersion: 36,
          targetSdkVersion: 36,
          minSdkVersion: 24,
          buildToolsVersion: '36.0.0',
          useLegacyPackaging: false,
          enableMinifyInReleaseBuilds: false,
          enableShrinkResourcesInReleaseBuilds: false,
        },
      },
    ],
  ],
  extra: {
    appNameIsWorkingTitle: true,
    androidPackageIsPlaceholder: true,
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || '',
    webBaseUrl: process.env.EXPO_PUBLIC_WEB_BASE_URL || '',
    supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL || '[OWNER_SUPPORT_EMAIL]',
  },
});
