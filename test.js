const fs = require("fs");
const http = require("http");

// Replace this with the path to an image on your computer
const imagePath = "C:\\Users\\masse\\Downloads\\test-clothing.jpg";

if (!fs.existsSync(imagePath)) {
  console.error(`Image not found: ${imagePath}`);
  console.log("Provide a real image path or use a different test method.");
  process.exit(1);
}

const imageBuffer = fs.readFileSync(imagePath);
const base64Image = imageBuffer.toString("base64");

const payload = JSON.stringify({ image: base64Image });

const options = {
  hostname: "localhost",
  port: 3000,
  path: "/analyze",
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(payload),
  },
};

const req = http.request(options, (res) => {
  let data = "";
  res.on("data", (chunk) => {
    data += chunk;
  });
  res.on("end", () => {
    console.log("Response:", JSON.stringify(JSON.parse(data), null, 2));
  });
});

req.on("error", (e) => {
  console.error(`Problem with request: ${e.message}`);
});

req.write(payload);
req.end();