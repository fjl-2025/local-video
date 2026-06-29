# ProGuard rules

# React Native Reanimated
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# Expo
-keep class expo.modules.** { *; }
-keep class org.unimodules.** { *; }

# Keep video player related
-keep class com.google.android.exoplayer2.** { *; }
