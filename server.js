#!/usr/bin/env node
import "dotenv/config";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

import { findBestPlace } from "./src/places.js";
import { decideAmountFromPriceLevel } from "./src/state.js";
import { payWithLocus } from "./src/payments.js";
import { speakWithClaude } from "./src/claude.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// API Routes

/**
 * POST /api/find-place
 * Find the best restaurant based on user preferences
 */
app.post("/api/find-place", async (req, res) => {
  try {
    const { prompt, lat, lng, cuisine = "chinese", googleKey } = req.body;

    if (!lat || !lng) {
      return res.status(400).json({ error: "Latitude and longitude are required" });
    }

    // Find best place
    const place = await findBestPlace({
      lat,
      lng,
      cuisine,
      googleKey: googleKey || process.env.GOOGLE_PLACES_API_KEY,
    });

    // Get AI response
    const enhancedPrompt = prompt
      ? `I want to eat at ${place.name} because ${prompt}. What do you think?`
      : `I found ${place.name} for you. It has a ${place.rating} rating. What do you think?`;

    const claudeResponse = await speakWithClaude(enhancedPrompt);

    res.json({
      name: place.name,
      address: place.address,
      rating: place.rating,
      distance_m: place.distance_m,
      priceLevel: place.priceLevel,
      claudeResponse,
    });
  } catch (error) {
    console.error("Error in /api/find-place:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/pay
 * Process payment through Locus
 */
app.post("/api/pay", async (req, res) => {
  try {
    const { restaurantName, amount } = req.body;

    if (!amount) {
      return res.status(400).json({ error: "Amount is required" });
    }

    const paymentResult = await payWithLocus({
      apiKey: process.env.LOCUS_API_KEY,
      base: process.env.LOCUS_BASE_URL,
      fromAccount: process.env.LOCUS_FROM_ACCOUNT,
      toAccount: process.env.LOCUS_TO_ACCOUNT,
      amount: parseFloat(amount),
      memo: `Sonetto payment to ${restaurantName}`,
    });

    res.json(paymentResult);
  } catch (error) {
    console.error("Error in /api/pay:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/health
 * Health check
 */
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

/**
 * GET /
 * Serve the main index.html
 */
app.get("/", (req, res) => {
  res.sendFile(join(__dirname, "index.html"));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Sonetto server running at http://localhost:${PORT}`);
  console.log(`📝 Visit http://localhost:${PORT} in your browser`);
});
