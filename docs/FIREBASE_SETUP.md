# Create Carepoint's own Firebase project (click-by-click)

You only do this once. It takes about 15 minutes. Use the Google account you want to own Carepoint (tasditdipto@gmail.com).
Button names in Google's consoles change from time to time, so if a label looks slightly different, pick the closest match.

## 1. Create the project
1. Open https://console.firebase.google.com and sign in.
2. Click **Create a project** (or **Add project**).
3. Name it **carepoint**. Click Continue.
4. Google Analytics: you can turn it off for now. Click **Create project**, wait, then **Continue**.

## 2. Turn on Google sign-in
1. Left menu → **Build** → **Authentication** → **Get started**.
2. Tab **Sign-in method** → click **Google** → switch **Enable** on → choose your support email → **Save**.
   (Phone-number login is added in Phase 1.)

## 3. Create the database
1. Left menu → **Build** → **Firestore Database** → **Create database**.
2. Location: choose **asia-south1 (Mumbai)**, the closest region to Bangladesh. This can't be changed later.
3. Choose **Start in production mode** → **Create**.

## 4. Publish Carepoint's security rules
1. In Firestore Database, open the **Rules** tab.
2. Delete everything in the box.
3. Open the file `firestore.rules` from the GitHub repo, copy all of it, and paste it into the box.
4. Click **Publish**.

## 5. Register the web app and copy its settings
1. Click the gear icon (top left) → **Project settings**.
2. Scroll to **Your apps** → click the **Web** icon (`</>`).
3. Nickname: **carepoint-web**. Don't tick Firebase Hosting yet. Click **Register app**.
4. You'll see a block of code with `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`.
   **Copy that block and paste it to Claude in the chat.** These values are not secret. Claude puts them in the right settings.

## 6. Get a Gemini API key (for the AI Care Assistant)
1. Open https://aistudio.google.com → **Get API key** → **Create API key** → choose the **carepoint** project.
2. Keep this key **private**. Don't paste it in public places. It goes into the server settings when we deploy (Phase 1.1); Claude will tell you exactly where.

## 7. Lock the web key to your website (after your domain is known)
1. Open https://console.cloud.google.com → choose the **carepoint** project.
2. **APIs & Services** → **Credentials** → click the key named **Browser key (auto created by Firebase)**.
3. **Application restrictions** → **Websites** → add your domains, for example `carepoint.com.bd/*`, `*.carepoint.com.bd/*`, and `carepoint.web.app/*`. Also add `localhost:3000/*` for testing.
4. **Save**.

## 8. Super admin
Done once with GitHub → Actions → **Make super admin** (type your Gmail), which creates an invite with role `super_admin`.
The first time you sign in to Carepoint with that Gmail, you become super admin automatically.
After that you invite your team from **Super Admin → Team & Roles**.
