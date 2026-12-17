# VidDJ Pro

Private Android project · landscape-first DJ-style application prototype.

- Package: `com.viddjpro.app`
- Platform: Android phone
- UI: Kotlin + Jetpack Compose
- Current source integration: YouTube search/metadata and official YouTube audiovisual player only.

## Important YouTube boundary

The requested workflow of taking audio from two YouTube videos and routing it into a third-party DJ mixer (crossfader, EQ, pitch, effects, recording) is not supported by the standard YouTube APIs and developer policies. This project intentionally does not extract streams, separate audio, download/cache videos, or process YouTube player audio externally.

A compliant implementation can search YouTube videos using the YouTube Data API and open/play them using the official YouTube player experience, subject to current API terms, branding, ads, player controls and playback restrictions. This does not make YouTube audio available to the app's DJ DSP engine.

If YouTube-only mixing is essential, obtain written authorization from YouTube and applicable rights holders for the exact use case before implementing it.

## Open in Android Studio

1. Open this repository in Android Studio (JDK 17).
2. Allow Gradle to sync and install Android SDK 35 if prompted.
3. Run the `app` configuration on an Android phone or emulator in landscape.

The repository contains Gradle project configuration; if the Gradle wrapper is absent, use Android Studio's Gradle integration or generate it locally with `gradle wrapper`.

## Current implementation

- Landscape-locked Android activity.
- Compose dark DJ-console prototype.
- Two visual deck panels and mixer controls (prototype UI only; not connected to YouTube audio).
- YouTube search UI placeholder.
- Compliance notes for future YouTube integration.

## Planned work

- Implement YouTube Data API search with a locally configured API key.
- Add official YouTube player integration.
- Add proper loading, error, accessibility and device lifecycle handling.
- Add automated tests and release signing.

Never commit API keys, OAuth secrets, signing keys or user tokens.
