const Anthropic = require("@anthropic-ai/sdk");

const API_KEY = process.env.ANTHROPIC_API_KEY;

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

async function estimatePrice(brand, condition) {
  const conditions = { mint: 1.0, excellent: 0.8, good: 0.6, fair: 0.4 };
  const basePrice = 40;
  const discount = conditions[condition] || 0.5;
  return Math.round(basePrice * discount);
}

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

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json");

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const { image } = req.body;

    if (!image) {
      res.status(400).json({ error: "No image provided" });
      return;
    }

    const analysis = await analyzePhoto(image);
    const price = await estimatePrice(analysis.brand, analysis.condition);
    const listing = await generateListing(analysis, price);

    res.status(200).json(listing);
  } catch (err) {
    console.error("Error:", err);
    res.status(500).json({ error: err.message });
  }
}