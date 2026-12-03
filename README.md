# Case Flow (PWA)

Private case notes for up to 20 clients, laid out like your Word case note template (Date, Present, Purpose, Child sighted, then General, Attachment/Parenting, Safety/Wellbeing, CFP, Services, Plan). Voice dictation, reminders, PIN lock, backups, one-tap Word export or email, and a daily reflection companion.
Runs in the browser and installs to your phone's home screen. Without cloud setup, data stays on this device in IndexedDB. Optional Supabase email login can sync clients, notes, and reminders across devices and send push reminders while the app is closed.

## Put it online with GitHub Pages
1. On github.com, create a new repository (e.g. `case-flow-app`). Free Pages needs it to be public; that's fine because it only holds code.
2. Upload every file and the `icons` folder from this project to the repo root (Add file > Upload files).
3. Repo > Settings > Pages > Source: "Deploy from a branch", Branch: `main`, Folder: `/ (root)` > Save.
4. After a minute it's live at `https://YOUR-USERNAME.github.io/case-flow-app/`.

## Install on your phone
- Android (Chrome): open the link > menu > Install app.
- iPhone (Safari): open the link > Share > Add to Home Screen.

## Cloud login and closed-app reminders
- Follow [SUPABASE-SETUP.md](SUPABASE-SETUP.md) to configure email login, cross-device sync, and the scheduled push sender.
- Until setup is complete, the app continues to store data locally and reminders only alert while it is open.
- Cloud sync stores readable note data in your Supabase project; it is not end-to-end encrypted. Check your organisation's privacy and hosting requirements before using it for sensitive notes.

## Guided note (no voice commands)
- Tap New note and the app walks you through one heading at a time: Present, Purpose, Child sighted, General, Attachment/Parenting, Safety/Wellbeing, CFP, Services, Plan.
- On each screen tap the big mic and just talk. Every pause becomes a new bullet. The button says Skip when a step is empty and Next when it has something.
- Present autofills: each client has a "usually present" list (set it on the client's Edit page, or tap "Make this the usual group" on the Present step). Tap names on or off, or add someone new. People you add are remembered as suggestions for that client.
- Child sighted is two big Yes / No buttons.
- The last step opens a Review screen with everything editable, then Save note, Save as Word, or Send to my email. Opening an old note goes straight to Review.
- "Professional wording" tidies casual speech into note-style language (fixed rules on your phone, not AI). Untick it to keep your exact words.

## Follow-up tasks
- The Tasks tab works as a follow-up task manager grouped by client: bullets from each note's **Plan** section appear automatically alongside any follow-up tasks you add directly and clients due for contact (14+ days since their last note).
- The lunar display is an approximate astronomical moon phase, not a local maramataka calendar. Maramataka names and practices vary by iwi and rohe; follow local knowledge.
- Reflection progress stays on this device and is included in Case Flow backups. The centre pathway is a contemporary reflection model inspired by AROHA, not a universal Māori framework.
- The animated background GIF and color follow the current weekday centre in AROHA when online. Without a connection, the day-colored background remains.
- Expand “Explore the full AROHA experience” to use AROHA’s original interactive resource inside the tab. It requires an internet connection; the daily reflection tools work offline.

## Appearance
- Choose dark or light appearance in Settings. Case Flow remembers the choice on this device. The accent and softly tinted page/card backgrounds follow AROHA’s centre for the current weekday and update while the app is open.

## Completion indicator
- The note screen shows a live "x of 9" bar and tappable section chips that tick off as you fill them in (tap a chip to jump to that section).
- Notes show an amber draft count (e.g. 4/9) until all nine are filled, then a green Complete badge. The home screen counts draft notes.

## Word and email
- Save as Word creates a .docx in your Downloads, formatted like your template.
- Send to my email opens your phone's share sheet with the Word file attached. Pick Gmail and paste your address (the app copies it for you). Add your address once in Settings.
- Say "next point" while dictating to start a new bullet.

## Notes
- Dictation uses the browser's speech recognition (best in Chrome on Android). Say each heading followed by "colon", then tap Sort into sections.
- Reminders alert while the app is open. With Supabase cloud sync and push configured, reminders can also alert when the app is closed.
- Export a backup from Settings regularly. Without cloud sync, clearing browser data deletes everything on that device.
- After you update files, reopen the app twice to pick up the new version.
