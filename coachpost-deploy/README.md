# CoachPost AI — Deployment Guide

LinkedIn post generator for coaches. Built on Justin Welsh + Jasmin Alić frameworks.

---

## Deploy in 3 Steps

### Step 1 — Push to GitHub

1. Create a new repo at github.com (name: `coachpost-ai`)
2. Upload ALL files from this folder into the repo
3. Make sure the structure looks like:
   ```
   coachpost-ai/
   ├── index.html
   ├── package.json
   ├── vite.config.js
   ├── .gitignore
   └── src/
       ├── main.jsx
       └── App.jsx
   ```

### Step 2 — Deploy on Vercel

1. Go to vercel.com → Sign in with GitHub
2. Click "Add New Project"
3. Select your `coachpost-ai` repo
4. Framework: **Vite** (auto-detected)
5. Click **Deploy**
6. Your app is live at `coachpost-ai.vercel.app` in ~2 minutes

### Step 3 — Update Your Google Apps Script

Paste this code into your Apps Script and redeploy as a new version:

```javascript
function doGet(e) {
  var p = e.parameter, cb = p.callback;
  var result = handle(p);
  var json = JSON.stringify(result);
  if (cb) return ContentService.createTextOutput(cb+"("+json+")").setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function getSheet() { return SpreadsheetApp.getActiveSpreadsheet().getActiveSheet(); }

function handle(p) {
  var ADMIN_PW = "vikas@admin2026";
  var sheet = getSheet();
  var data = sheet.getDataRange().getValues();
  if (data.length === 0) {
    sheet.appendRow(["name","email","password","plan","planStart","planExpiry","status"]);
    data = sheet.getDataRange().getValues();
  }
  var h = data[0].map(function(v){ return v.toString().trim(); });
  function col(k){ return h.indexOf(k); }
  function findUser(email) {
    for (var i=1; i<data.length; i++) {
      if (data[i][col("email")].toString().toLowerCase().trim()===email.toLowerCase().trim())
        return { row:data[i], rowNum:i+1 };
    }
    return null;
  }

  if (p.action === "login") {
    var f = findUser(p.email);
    if (!f) return {status:"not_found"};
    if (f.row[col("password")].toString() !== p.password) return {status:"wrong_password"};
    var exp = f.row[col("planExpiry")].toString().trim();
    if (exp && new Date(exp) < new Date()) return {status:"expired"};
    return {status:"ok", user:{
      name:f.row[col("name")].toString(), email:f.row[col("email")].toString(),
      plan:f.row[col("plan")].toString(), planStart:f.row[col("planStart")].toString(),
      planExpiry:exp, status:f.row[col("status")].toString()
    }};
  }

  if (p.adminPassword !== ADMIN_PW) return {status:"unauthorized"};

  if (p.action === "listUsers") {
    return {status:"ok", users: data.slice(1).map(function(r){ return {
      name:r[col("name")].toString(), email:r[col("email")].toString(),
      plan:r[col("plan")].toString(), planStart:r[col("planStart")].toString(),
      planExpiry:r[col("planExpiry")].toString(), status:r[col("status")].toString()
    };})};
  }
  if (p.action === "addUser") {
    if (findUser(p.email)) return {status:"already_exists"};
    sheet.appendRow([p.name,p.email,p.password,"Full Access",new Date().toISOString().split("T")[0],p.planExpiry,"active"]);
    return {status:"ok"};
  }
  if (p.action === "updateExpiry") {
    var f=findUser(p.email); if(!f) return {status:"not_found"};
    sheet.getRange(f.rowNum,col("planExpiry")+1).setValue(p.planExpiry);
    sheet.getRange(f.rowNum,col("status")+1).setValue("active");
    return {status:"ok"};
  }
  if (p.action === "deleteUser") {
    var f=findUser(p.email); if(!f) return {status:"not_found"};
    sheet.deleteRow(f.rowNum); return {status:"ok"};
  }
  return {status:"error",message:"Unknown action"};
}
```

**Sheet column headers (Row 1):**
| A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|
| name | email | password | plan | planStart | planExpiry | status |

---

## Admin Panel

- Open your live app → Login page → click **Admin Panel** at the bottom
- Password: `vikas@admin2026`
- Add users, update expiry dates, remove users

## How Subscriptions Work

1. Customer pays → you add them in Admin Panel (name, email, password, expiry date)
2. Share their email + password with them via WhatsApp
3. When plan expires → they get blocked automatically
4. When they renew → update their expiry date in Admin Panel → they're back in instantly

---

## Local Development

```bash
npm install
npm run dev
```

Open http://localhost:5173
