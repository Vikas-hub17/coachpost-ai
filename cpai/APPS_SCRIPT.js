// CoachPost AI — Google Apps Script
// Paste ALL of this into your Apps Script editor.
// Then: Deploy → Manage deployments → Edit → New version → Deploy
// IMPORTANT: Keep ADMIN_PW in sync with VITE_ADMIN_TOKEN in Vercel

function doGet(e) {
  var p = e.parameter, cb = p.callback;
  var result = handle(p);
  var json = JSON.stringify(result);
  if (cb) return ContentService.createTextOutput(cb+"("+json+")").setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function getSheet() { return SpreadsheetApp.getActiveSpreadsheet().getActiveSheet(); }

function handle(p) {
  var ADMIN_PW = "YOUR_ADMIN_TOKEN_HERE"; // Must match VITE_ADMIN_TOKEN in Vercel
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
