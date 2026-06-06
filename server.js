const Anthropic = require("@anthropic-ai/sdk");
const http = require("http");
require("dotenv").config();

const PORT = 3000;
const API_KEY = process.env.ANTHROPIC_API_KEY;

// 1. PHOTO ANALYSIS
async function analyzePhoto(base64Image) {
  let mediaType = "image/jpeg";
  if (base64Image.startsWith("/9j/")) {
    mediaType = "image/jpeg";
  } else if (base64Image.startsWith("iVBORw0KGgo")) {
    mediaType = "image/png";
  } else if (base64Image.startsWith("UklGRi")) {
    mediaType = "image/webp";
  } else if (base64Image.startsWith("Gif8")) {
    mediaType = "image/gif";
  }

  console.log("Detected media type:", mediaType);

  const client = new Anthropic({
    apiKey: API_KEY,
  });

  const response = await client.messages.create({
    model: "claude-opus-4-1-20250805",
    max_tokens: 500,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: mediaType,
              data: base64Image,
            },
          },
          {
            type: "text",
            text: "Analyze this clothing item for a Vinted listing. Extract: brand, garment_type (e.g., jacket, blazer, sweater, pants), condition (mint/excellent/good/fair), color, size, visible defects. Return ONLY valid JSON with these keys: brand, garment_type, condition, color, size, defects. No preamble, no markdown.",
          },
        ],
      },
    ],
  });

  let text = response.content[0].text;
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    text = jsonMatch[0];
  }
  return JSON.parse(text);
}

// 2. PRICE ESTIMATE
async function estimatePrice(brand, condition) {
  const conditions = { mint: 1.0, excellent: 0.8, good: 0.6, fair: 0.4 };
  const basePrice = 40;
  const discount = conditions[condition] || 0.5;
  return Math.round(basePrice * discount);
}

// 3. LISTING GENERATOR
async function generateListing(analysis, price) {
  const client = new Anthropic({
    apiKey: API_KEY,
  });

  const titleResponse = await client.messages.create({
    model: "claude-opus-4-1-20250805",
    max_tokens: 60,
    messages: [
      {
        role: "user",
        content: `Generate a catchy Vinted listing title (max 60 chars) for a ${analysis.condition} ${analysis.garment_type || "item"}. Brand: ${analysis.brand || "Designer"}. Color: ${analysis.color}. Make it searchable and appealing. Just the title, no quotes.`,
      },
    ],
  });

  const title = titleResponse.content[0].text.trim();

  return {
    title: title,
    description: `${analysis.garment_type || "Item"} in ${analysis.condition} condition. Color: ${analysis.color}. Size: ${analysis.size}. ${
      analysis.defects && analysis.defects !== "none"
        ? `Defects: ${analysis.defects}.`
        : "No visible defects."
    }`,
    price: price,
    shipping: { weight: "300g", costEUR: 3.0, recommendation: "buyer" },
  };
}

// HTTP SERVER
const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json");

  if (req.url === "/" && req.method === "GET") {
    res.writeHead(200);
    res.end(JSON.stringify({ message: "Server running. POST to /analyze" }));
    return;
  }

  if (req.url === "/analyze" && req.method === "POST") {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk.toString();
    });

    req.on("end", async () => {
      try {
        const { image } = JSON.parse(body);

        if (!image) {
          res.writeHead(400);
          res.end(JSON.stringify({ error: "No image provided" }));
          return;
        }

        console.log("Analyzing photo...");
        const analysis = await analyzePhoto(image);
        console.log("Analysis:", analysis);

        const price = await estimatePrice(analysis.brand, analysis.condition);
        console.log("Price:", price);

        const listing = await generateListing(analysis, price);

        res.writeHead(200);
        res.end(JSON.stringify(listing));
      } catch (err) {
        console.error("Error:", err);
        res.writeHead(500);
        res.end(JSON.stringify({ error: err.message }));
      }
    });
  } else {
    res.writeHead(404);
    res.end(JSON.stringify({ error: "Not found" }));
  }
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log("POST image to http://localhost:3000/analyze");
});