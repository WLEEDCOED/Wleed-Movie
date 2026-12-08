# Stremio alignment engine

The alignment implementation is from Stremio Core at revision `feff147bc1be9585ecde5a902065704b8d7414d7` (`src/models/player/subtitle_alignment.rs`), under the included MIT license. This adapter retains the offset matcher and its checks. It accepts raw reference cues, so the Stremio signature decoder and subtitle file parsers were removed. The trial does not call the Supporters service.

Run these commands from the project root to regenerate the browser asset:

```powershell
rustup target add wasm32-unknown-unknown
rustc --edition 2021 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=s -C panic=abort -C strip=symbols vendor/stremio-alignment/lib.rs -o public/subtitle-sync-engine.wasm
Copy-Item vendor/stremio-alignment/LICENSE.md public/subtitle-sync-engine-license.txt
```

The demo delays a copy of a real Arabic track by 3 seconds and compares it with the original cue timings. It tests the matcher, never asserts the original timings match the current stream. The one-button flow fetches up to three English subtitle references automatically. Duplicate timing sequences are excluded. Two accepted alignment estimates must agree within 500 ms before a candidate offset is used. Agreement between external subtitles is not verification against the embed video, and the UI labels it as a candidate. When references are missing or disagree, the Arabic track keeps its original timing. The Vidora URL carries only a title, fixed offset and source-track SHA-256 so it cannot silently apply the offset to a different file. The CineSrc overlay uses origin-checked playback messages. Atlantic uses manual SRT import.
