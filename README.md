# Our Story

The complete updated memory website, ready to open in VS Code and upload to a private GitHub repository.

## Pehle extract aur open karo

1. ZIP ko **Downloads** mein save karo.
2. ZIP par right-click → **Extract All** → **Extract**.
3. Extracted folder mein `index.html` seedha mil jaayega. Usi folder mein baaki website files bhi hain.
4. VS Code → **File → Open Folder** → extracted folder select karo.
5. `index.html` ko Chrome/Edge mein kholo, ya VS Code Live Server se chalao.
6. Chat mein diya hua current password enter karo aur **Hamari film chalao** dabao.

## GitHub par upload

1. VS Code mein isi folder ko open rakho.
2. **Source Control** → **Initialize Repository**.
3. Commit message: `Add memory website` → **Commit**.
4. **Publish to GitHub** → apne account se sign in karo.
5. **Publish to GitHub private repository** choose karo.

Agar GitHub par repository pehle bana chuke ho, terminal se bhi upload kar sakte ho. Neeche placeholder URL ko apne private repository ke actual HTTPS URL se replace karna hai:

```powershell
git init
git add .
git commit -m "Add memory website"
git branch -M main
git remote add origin YOUR_PRIVATE_REPOSITORY_HTTPS_URL
git push -u origin main
```

Repository upload aur live website alag steps hain. Private repository ka link Sufiya ko live website nahi dikhayega. Shareable website ke liye hosting setup karna hoga. GitHub Free par private repositories ke liye GitHub Pages available nahi hai. Hosting ke waqt saari files ek saath rakhna, khaas taur par `vault.js`.

Official reference: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site

## Website mein kya hai

- 10 story chapters and 19 unique photographs.
- Your supplied original song, approximately 3 minutes 46 seconds.
- Cinematic photo film with crossfades, gentle zoom, play/pause, next/previous, seek, mute/volume and replay.
- Final couple photo and a button opening the special letter.
- Responsive photo framing, including sideways photos.
- The same password protection, with memories, photos and song stored in the encrypted bundle.

There is no npm installation, backend, API key, external font or external media server. `vault.js` contains the encrypted media and text; do not delete it. The password is not written into the website source.

## Verification

The updated song and existing memories were verified byte-for-byte after decryption. Password rejection, encrypted-file integrity, script syntax, asset references and slideshow controls were checked. Browser playback, navigation, photo rotation and film-to-letter transition were tested. Desktop 1280 x 720 and mobile 390 x 844 browser layouts were inspected.

## Agar download ke baad blank preview dikhe

ZIP ke preview mein website nahi chalegi. Download button se ZIP save karo, phir File Explorer mein **Extract All** karo. Website extracted folder ke `index.html` se khulti hai.
