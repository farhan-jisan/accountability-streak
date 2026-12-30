# Accountability

A web app for a group of friends. Exams, lectures and practice become daily tasks, missed ones carry over, and everyone sees how everyone is doing.

## Put it online for free

You need one Google account. Your friends only need the link.

1. Go to https://console.firebase.google.com and create a project. Stay on the free Spark plan. You don't need Analytics or a card.
2. In **Authentication**, choose **Get started**, then turn on **Email/Password**.
3. In **Firestore Database**, create a database in **production mode**. Pick a location near you; it can't be changed later.
4. In **Project settings**, under **Your apps**, add a **Web** app. Firebase shows a block of settings.
5. Copy `.env.example` to `.env` and fill it in from that block.
6. In this folder, run:

   ```
   npm install
   npx firebase login
   npm run build
   npx firebase deploy --only firestore,hosting --project YOUR_PROJECT_ID
   ```

7. Open the address it prints, create your account and group, and send friends the invite link from the Group tab.

To publish a later change, run the last two commands again.

## On an iPhone

Open the site in Safari and save the password when asked. Face ID can fill it in after that. To add the app to the home screen, use Share, then Add to Home Screen.

## Work on it

- `npm run dev` starts the app on this computer. With a filled-in `.env` it uses your real Firebase project. Without one it expects local emulators.
- `npm test` checks the planning rules.
- `npm run test:rules` and `npm run e2e` check privacy rules and the whole app. They use local emulators, which need Java 25 or newer.

Planning rules are in `src/logic`, saving and syncing in `src/data`, screens in `src/ui`, and privacy rules in `firestore.rules`.

## Known limits

- One group per person. Members can't be removed, and an invite link can't be replaced, so share it only with friends.
- No phone notifications.
- Locks are enforced by the server, but someone with technical skill could still fake their own streak or the day they finished a task.
