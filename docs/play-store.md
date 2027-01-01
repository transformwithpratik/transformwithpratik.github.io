# Putting the app on the Play Store later

The site is already an installable app (`site.webmanifest`, `sw.js`, `/app/`). Android can wrap it as a
Play Store app (a Trusted Web Activity), so there is one codebase: when the site changes, the app changes.
Checked on 1 January 2027. Google changes these rules, so check the links again before you start.

## What has to be true first
1. **An address you own.** The app is tied to one web address for good. Buy the domain and move the site
   there first (see SETUP-V3.md, hosting). GitHub Pages is not meant for running a business.
2. **The wrapper.** PWABuilder (pwabuilder.com) or Google's Bubblewrap makes the `.aab` file from
   `site.webmanifest`. New apps must target Android 16 (API level 36) since 31 August 2026, so use a current version.
3. **Proof that the site and the app belong together.** Play Console shows a SHA-256 fingerprint; it goes into
   `/.well-known/assetlinks.json`. Without it the app shows a browser bar at the top. `_config.yml` already
   publishes that folder.
4. **A Play Console account** (one-time 25 US dollars). A personal account must run a closed test with at least
   12 people for 14 days in a row before going public. A registered business account does not have that step.

## Forms in Play Console
- **Health apps declaration**: "Activity and fitness" and "Nutrition and weight management".
- **Data safety**: name, email, weight, body measurements, photos, food and workout logs; photos and chat
  sent to Google Gemini when the client agrees; encrypted in transit; people can ask for deletion.
- **Account deletion link**: `/privacy/#delete-account`. Clients can also delete their account in the app (Profile).
- **Privacy policy link**: `/privacy/`.
- **Payments**: coaching by a real person is a service, but anything digital sold inside the app falls under
  Google Play billing rules. Keep payment outside the app until you have checked this.
- **Listing pictures**: `assets/app/` has three phone screenshots (1080 x 1920) and `assets/icon-512.png`.

## iPhone
There is no App Store step needed: Add to Home Screen from Safari gives the same app. Apple often rejects
apps that are only a wrapped website, so a separate iPhone app would need features of its own.

## Sources
- Testing rule: https://support.google.com/googleplay/android-developer/answer/14151465
- Trusted Web Activity: https://developer.android.com/develop/ui/views/layout/webapps/guide-trusted-web-activities-version2
- Target level: https://support.google.com/googleplay/android-developer/answer/11926878
- Health declaration: https://support.google.com/googleplay/android-developer/answer/14738291
- Account deletion: https://support.google.com/googleplay/android-developer/answer/13327111
