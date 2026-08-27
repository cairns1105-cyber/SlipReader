# ระบบบันทึก Slip โอนเงินลง Google Sheet & Google Drive (ด้วย Google Apps Script)

ระบบนี้ใช้สำหรับทำ LINE Bot ที่สามารถรับรูปภาพสลิปโอนเงิน (Slip) ส่งไปให้ Gemini AI อ่านข้อมูล (OCR) จากนั้นนำข้อมูลลง **Google Sheet** และบันทึกรูปภาพเก็บไว้ใน **Google Drive** อัตโนมัติ

## 📌 สิ่งที่ต้องเตรียม

1. บัญชี [LINE Developers](https://developers.line.biz/) (เพื่อสร้าง Messaging API Channel)
2. บัญชี Google (สำหรับ Google Sheet, Google Drive และ Google Apps Script)
3. คีย์ [Gemini API](https://aistudio.google.com/) (ฟรี)

---

## 🛠️ ขั้นตอนการติดตั้ง

### 1. สร้าง Google Sheet และ Folder
1. เข้าไปที่ Google Drive สร้างโฟลเดอร์ใหม่ เช่น `SlipImages`
   - นำ ID ของโฟลเดอร์มาเก็บไว้ (ID จะอยู่ด้านหลังสุดของ URL เช่น `https://drive.google.com/drive/folders/XXXXXXXXXXXX`)
2. สร้าง Google Sheet ใหม่ เพื่อใช้เก็บข้อมูล
   - นำ ID ของ Sheet มาเก็บไว้ (ID จะอยู่ตรงกลาง URL เช่น `https://docs.google.com/spreadsheets/d/XXXXXXXXXXXX/edit`)
   - แนะนำให้ตั้งชื่อคอลัมน์ในแถวแรกดังนี้: `เวลาบันทึก`, `เวลาที่โอน`, `จำนวนเงิน`, `ผู้โอน`, `ผู้รับ`, `เลขอ้างอิง`, `ลิ้งก์รูปภาพ`

### 2. ตั้งค่า Google Apps Script
1. เปิด Google Sheet ที่สร้างไว้ ไปที่เมนู **ส่วนขยาย (Extensions)** -> **Apps Script**
2. คัดลอกโค้ดจากไฟล์ `Code.gs` ไปวางใน Apps Script
3. คัดลอกโค้ดจากไฟล์ `appsscript.json` ไปวางใน Apps Script
   - *(ถ้าไม่เห็นไฟล์ appsscript.json ให้ไปที่ การตั้งค่าโครงการ (รูปเฟือง) -> ติ๊กถูกที่ "แสดงไฟล์ Manifest appsscript.json")*
4. ไปที่ไฟล์ `Code.gs` และแก้ค่าตัวแปรด้านบนสุด 4 ตัวให้ถูกต้อง:
   - `LINE_ACCESS_TOKEN`
   - `GEMINI_API_KEY`
   - `SHEET_ID`
   - `DRIVE_FOLDER_ID`

### 3. Deploy เป็น Web App
1. คลิกปุ่ม **การทำให้ใช้งานได้ (Deploy)** แถบขวาบน -> **การทำให้ใช้งานได้รายการใหม่ (New deployment)**
2. เลือกประเภท (Select type) เป็น **เว็บแอป (Web app)**
3. ตั้งค่าดังนี้:
   - สิทธิ์การเข้าถึง (Who has access): **ทุกคน (Anyone)** หรือ **ทุกคนที่ไม่ระบุตัวตน (Anyone, even anonymous)**
4. คลิก Deploy และกดยืนยันสิทธิ์การเข้าถึงด้วย Google Account ของคุณ
5. คัดลอก **URL ของเว็บแอป (Web App URL)** ที่ได้มาเก็บไว้

### 4. เชื่อมต่อกับ LINE Bot
1. เข้าสู่ระบบ [LINE Developers Console](https://developers.line.biz/)
2. สร้าง Provider และ Channel ใหม่แบบ **Messaging API**
3. ไปที่แท็บ **Messaging API**
   - ส่วน **Webhook URL**: นำ Web App URL ที่ได้จากข้อ 3. มาวาง แล้วกด Verify
   - เปิดสวิตช์ **Use webhook**
   - ไปที่ส่วน **Channel access token (long-lived)** กดปุ่ม Issue เพื่อสร้าง Token (นำ Token นี้ไปใส่ในไฟล์ `Code.gs` ข้อ 2.4 ด้วย และ Deploy ใหม่อีกครั้ง)
4. เลื่อนไปด้านล่าง กดปุ่ม Edit ตรง **Auto-reply messages** เพื่อปิดข้อความตอบกลับอัตโนมัติ

🎉 **เสร็จเรียบร้อย! ลองแอด LINE Bot ของคุณและส่งรูปสลิปไปทดสอบได้เลย**
