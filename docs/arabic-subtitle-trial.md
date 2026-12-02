# Automatic Arabic subtitle trial

Baseline: `573601f` on `main`. This branch is an isolated experiment; leave the existing public domain pointing at its current deployment.

Hosted separately in the `wleedmovie-subtitle-trial` Vercel project. Its production domain is `https://wleedmovie-subtitle-trial-five.vercel.app`, with the entry page at `/subtitle-trial`. Only the locally configured TMDB and SubDL settings are copied to this project; admin credentials and analytics storage are not shared. `vercel.json` explicitly selects the existing Next.js framework for the new project.

Enable only on the trial deployment with `NEXT_PUBLIC_AUTO_ARABIC_SUBTITLES_TRIAL=true` at build time. Without the flag, existing players keep their original URLs and the trial landing page returns 404.

Vidora's documented `sub_file` and `sub_label` parameters load a same-site VTT track. The existing subtitle endpoint finds and normalizes Arabic files from the configured sources. Vidora selects its external track automatically and renders cues against its own video clock, including after seeking and fullscreen. No parent-page subtitle overlay, new AI subscription, altered sandbox permissions, or polling is introduced. Existing resume parameters are retained by PlayerFrame.

This does not transcribe or translate audio, does not guarantee a file exists for every title, and cannot establish a release-to-release synchronization offset without matching the video version. Test visible dialogue timing. Missing-file responses are empty VTT with no-store, so a miss is not cached for a day. Existing subtitle controls and downloads remain available.

## Manual checks

- Choose Vidora on a movie and a TV episode. Check that Arabic is selected without a manual upload.
- Seek forward and back, resume through Continue Watching, and check the dialogue timing.
- Check full screen on laptop, iPhone and iPad, including in standalone mode.
- Toggle the trial off; the original URL and subtitle controls must return.
- Switch CineSrc / Atlantic; neither receives external-track query parameters.
- Leave popup blocking enabled throughout. Verify no popup or top-level navigation on player interaction.
- A title without a downloadable Arabic file must keep working with its original subtitle options.

## Rollback

The public site remains on its original deployment. Stop using the trial URL to return immediately. To disable a future deployment, remove the build-time flag and rebuild. Do not reset or overwrite the user's unrelated work in the main checkout. If the branch is merged later, revert only its scoped feature commit.

## Verified on 2026-12-02

- TypeScript, scoped ESLint, production build and URL identity/fallback checks passed.
- The actual embedded Vidora player fetched 1,339 Arabic VTT cues for movie 603 and 475 for Modern Family (1421), season 2 episode 19, from the standalone trial origin.
- Opening the captions menu showed the external Arabic track already selected with a checkmark, without selecting it manually.
- Disable toggle removed the external-track parameters; Atlantic remained unchanged. The sandbox retained its existing permissions and the test opened zero popups.
- The TV flow and checkbox layout passed Chromium emulation at iPhone 13 (390px) and iPad Pro 11 (834px) sizes. Native Safari/iPad hardware and exact dialogue timing still need user testing; no claim of perfect synchronization is made.
- The original production domain still returns 404 for `/subtitle-trial`; its main checkout remains at the baseline with the same four pre-existing user edits untouched.
