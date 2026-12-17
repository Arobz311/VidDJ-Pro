# YouTube integration boundary

Use documented YouTube Data API capabilities for search and metadata, and the official YouTube player experience for playback. Follow the current YouTube API Services Terms and Developer Policies.

Do not implement:
- YouTube stream URL extraction or unofficial player endpoints.
- Audio-only extraction or separation from audiovisual content.
- Downloading or caching videos/audio without written approval.
- Background playback outside permitted player behavior.
- Routing YouTube player audio into external mixer/DSP controls (EQ, pitch, crossfader, effects or recording).

The product requirement “YouTube-only source” combined with “mix audio from two YouTube videos” is not available through the standard YouTube API. It requires explicit written authorization from YouTube and relevant rights holders for the intended workflow.

References:
- https://developers.google.com/youtube/terms/developer-policies/
- https://developers.google.com/youtube/terms/developer-policies-guide
