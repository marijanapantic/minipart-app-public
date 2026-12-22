# Serbian brochure audio

`minipart-brosura-sr.mp3` is the web playback copy of the supplied
`ElevenLabs_MINIPART_ElevenLabs_Studio_final.mp3` (34:32).

The MP3 container was rebuilt with FFmpeg using `-map 0:a:0 -c:a copy
-map_metadata -1 -write_xing 1`, removing embedded artwork and rebuilding
seek metadata without re-encoding the audio. The supplied original in Downloads
was not modified. Both files produce this SHA-256 when decoded to PCM by FFmpeg:

`f35591aaadd2ab6267cd3629b915a9eecd152a8cbcbc5499ef20f4464c4a7c0c`

The player buffers this file once on first play to avoid partial-response failures
on static preview servers. Keep the source URL version in `brosura/index.html`
updated when replacing the recording so browsers do not reuse older audio bytes.

Chapter recordings (`chapter-01-sr.mp3` through `chapter-12-sr.mp3`) correspond
in order to supplied files numbered 00–11. Each uses the same lossless audio-only
remux as the main recording. Decoded SHA-256 hashes were compared with each
original and matched. Actual durations are stored in `_data/brochure_sr.yml`.
The shared player buffers only the selected recording and cancels an outstanding
load when another chapter is selected. It never advances automatically.
