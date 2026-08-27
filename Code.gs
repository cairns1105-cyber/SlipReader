// ==========================================
// การตั้งค่าตัวแปร (Configuration)
// ==========================================
const LINE_ACCESS_TOKEN = 'ใส่_LINE_CHANNEL_ACCESS_TOKEN_ที่นี่';
const GEMINI_API_KEY = 'ใส่_GEMINI_API_KEY_ที่นี่';
const SHEET_ID = 'ใส่_GOOGLE_SHEET_ID_ที่นี่';
const DRIVE_FOLDER_ID = 'ใส่_GOOGLE_DRIVE_FOLDER_ID_ที่นี่';

// ==========================================
// Webhook เข้าสู่ระบบ (doPost)
// ==========================================
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return ContentService.createTextOutput("OK");
    }

    const eventData = JSON.parse(e.postData.contents);
    const events = eventData.events;

    for (let i = 0; i < events.length; i++) {
      const event = events[i];
      const replyToken = event.replyToken;

      // ตรวจสอบว่าส่งมาเป็นรูปภาพหรือไม่
      if (event.type === 'message' && event.message.type === 'image') {
        const messageId = event.message.id;
        handleImageMessage(replyToken, messageId);
      } 
      // ตอบกลับถ้าไม่ใช่รูปภาพ
      else if (event.type === 'message') {
         replyLineMessage(replyToken, "กรุณาส่งรูปภาพ Slip โอนเงินมาให้ตรวจสอบครับ");
      }
    }
  } catch (error) {
    console.error("Error in doPost: " + error.message);
  }
  
  return ContentService.createTextOutput("OK");
}

// ==========================================
// จัดการรูปภาพที่ได้รับ
// ==========================================
function handleImageMessage(replyToken, messageId) {
  try {
    // 1. โหลดรูปภาพจาก LINE
    const imageBlob = getLineImage(messageId);
    if (!imageBlob) {
      replyLineMessage(replyToken, "เกิดข้อผิดพลาดในการโหลดรูปภาพจาก LINE");
      return;
    }

    // 2. บันทึกรูปลง Google Drive
    const driveFile = saveImageToDrive(imageBlob);
    const driveUrl = driveFile.getUrl();

    // 3. ส่งรูปให้ Gemini AI อ่านค่า
    const extractedData = extractSlipDataWithGemini(imageBlob);

    if (extractedData && extractedData.status === "success") {
      // 4. บันทึกข้อมูลลง Google Sheet
      appendDataToSheet(extractedData.data, driveUrl);

      // 5. ส่งข้อความยืนยัน
      const replyText = `✅ บันทึกข้อมูลเรียบร้อย!\n` +
                        `ยอดเงิน: ${extractedData.data.amount} บาท\n` +
                        `วัน/เวลา: ${extractedData.data.datetime}\n` +
                        `ผู้โอน: ${extractedData.data.sender}\n` +
                        `ผู้รับ: ${extractedData.data.receiver}`;
      replyLineMessage(replyToken, replyText);
    } else {
      replyLineMessage(replyToken, "❌ ไม่สามารถอ่านข้อมูล Slip ได้ กรุณาลองอีกครั้งครับ\n(หรือภาพที่ส่งมาอาจไม่ใช่ Slip โอนเงิน)");
    }
  } catch (error) {
    console.error("Error in handleImageMessage: " + error.message);
    replyLineMessage(replyToken, "❌ เกิดข้อผิดพลาดในระบบ: " + error.message);
  }
}

// ==========================================
// ดึงไฟล์รูปจาก LINE Messaging API
// ==========================================
function getLineImage(messageId) {
  const url = `https://api-data.line.me/v2/bot/message/${messageId}/content`;
  const options = {
    method: "get",
    headers: {
      "Authorization": `Bearer ${LINE_ACCESS_TOKEN}`
    },
    muteHttpExceptions: true
  };
  const response = UrlFetchApp.fetch(url, options);
  if (response.getResponseCode() === 200) {
    return response.getBlob().setName(`slip_${new Date().getTime()}.jpg`);
  }
  return null;
}

// ==========================================
// บันทึกไฟล์รูปภาพลง Google Drive
// ==========================================
function saveImageToDrive(blob) {
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file;
}

// ==========================================
// สกัดข้อมูลจาก Slip ด้วย Gemini API
// ==========================================
function extractSlipDataWithGemini(blob) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;
  
  // แปลงภาพเป็น Base64
  const base64Image = Utilities.base64Encode(blob.getBytes());
  
  // Prompt สั่งให้ดึงข้อมูลเป็น JSON
  const prompt = `
  คุณคือ AI สำหรับอ่านข้อมูลสลิปโอนเงินธนาคารของไทย
  จงอ่านข้อมูลจากสลิปโอนเงินที่แนบมา และคืนค่าออกมาเป็นรูปแบบ JSON ล้วนๆ ห้ามมีเครื่องหมาย markdown หรือ \`\`\`json ครอบ
  
  โครงสร้าง JSON ที่ต้องการ:
  {
    "status": "success หรือ error (ถ้าไม่ใช่สลิปโอนเงินให้ตอบ error)",
    "data": {
      "datetime": "วันและเวลาโอนเงิน (เช่น 27/08/2026 12:00)",
      "amount": "จำนวนเงิน (ตัวเลขเท่านั้น เช่น 500.00)",
      "sender": "ชื่อหรือบัญชีผู้โอน",
      "receiver": "ชื่อหรือบัญชีผู้รับเงิน",
      "ref_no": "เลขที่อ้างอิง หรือ รหัสอ้างอิง"
    }
  }
  `;

  const payload = {
    "contents": [
      {
        "parts": [
          { "text": prompt },
          {
            "inline_data": {
              "mime_type": "image/jpeg",
              "data": base64Image
            }
          }
        ]
      }
    ],
    "generationConfig": {
      "temperature": 0.1,
      "topK": 1,
      "topP": 1,
      "responseMimeType": "application/json"
    }
  };

  const options = {
    "method": "post",
    "contentType": "application/json",
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };

  const response = UrlFetchApp.fetch(url, options);
  
  if (response.getResponseCode() === 200) {
    const json = JSON.parse(response.getContentText());
    if (json.candidates && json.candidates.length > 0) {
      const textResult = json.candidates[0].content.parts[0].text;
      try {
        return JSON.parse(textResult);
      } catch (e) {
        console.error("Failed to parse Gemini output: " + textResult);
        return { status: "error" };
      }
    }
  }
  console.error("Gemini API Error: " + response.getContentText());
  return { status: "error" };
}

// ==========================================
// บันทึกข้อมูลลง Google Sheet
// ==========================================
function appendDataToSheet(data, driveUrl) {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getActiveSheet();
  // เรียงลำดับคอลัมน์: Timestamp, วันเวลาโอน, จำนวนเงิน, ผู้โอน, ผู้รับ, เลขที่อ้างอิง, Link รูปภาพ
  sheet.appendRow([
    new Date(), // วันเวลาที่บันทึกลงระบบ
    data.datetime,
    data.amount,
    data.sender,
    data.receiver,
    data.ref_no,
    driveUrl
  ]);
}

// ==========================================
// ส่งข้อความตอบกลับไปหาผู้ใช้ LINE
// ==========================================
function replyLineMessage(replyToken, text) {
  const url = "https://api.line.me/v2/bot/message/reply";
  const payload = {
    "replyToken": replyToken,
    "messages": [
      {
        "type": "text",
        "text": text
      }
    ]
  };

  const options = {
    "method": "post",
    "headers": {
      "Authorization": `Bearer ${LINE_ACCESS_TOKEN}`,
      "Content-Type": "application/json"
    },
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };

  UrlFetchApp.fetch(url, options);
}
