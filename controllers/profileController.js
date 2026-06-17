import pool from "../config/db.js";
import { fetchGitHubProfile } from "../services/githubService.js";
import { validateUsername } from "../helpers/validators.js";
import {
  getSyncedAt,
  upsertUser,
  refreshRepositories,
  refreshLanguages,
  refreshActivity,
  refreshSocials,
  refreshOrganizations,
  getAllProfiles as getAllProfilesFromDB,
  getProfileByUsername,
  deleteProfileByUsername,
} from "../models/profileModel.js";

// ROUTE 1: Analyze & Store Profile
// POST /api/profiles/analyze
// Body: { "username": "torvalds" }
export async function analyzeProfile(req, res) {
  // Validate and sanitize username before anything else
  const {
    valid,
    reason,
    sanitized: username,
  } = validateUsername(req.body.username);
  if (!valid) {
    return res.status(400).json({ error: reason });
  }

  try {
    // Rate limiting: skip re-fetch if synced within last 60 minutes
    const existing = await getSyncedAt(username);
    if (existing.length > 0) {
      const lastSync = new Date(existing[0].synced_at);
      const minutesSinceSync = (Date.now() - lastSync) / 1000 / 60;
      if (minutesSinceSync < 60) {
        return res.status(200).json({
          message: `Using cached data for '${username}'. Last synced ${Math.round(minutesSinceSync)} minute(s) ago.`,
          cached: true,
        });
      }
    }

    // Fetch fresh data from GitHub
    const githubData = await fetchGitHubProfile(username);
    const {
      userData,
      repositories,
      languages,
      socials,
      organizations,
      activityDays,
    } = githubData;

    // Start MySQL transaction: all tables sync atomically
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Insert / Updates core user data
      await upsertUser(connection, userData);
      await refreshRepositories(connection, userData.id, repositories);
      await refreshLanguages(connection, userData.id, languages);
      const activeDays = activityDays.filter(
        (day) => day.contribution_count > 0,
      );
      await refreshActivity(connection, userData.id, activeDays);
      await refreshSocials(connection, userData.id, socials);
      await refreshOrganizations(connection, userData.id, organizations);
      await connection.commit();

      connection.release(); // Release connection back to pool

      // Return success response
      res.status(200).json({
        message: `Successfully analyzed and stored profile for '${username}'.`,
        cached: false,
        metrics: {
          repos_analyzed: repositories.length,
          total_stars: userData.total_stars_received,
          languages_detected: languages.length,
          active_contribution_days: activeDays.length,
          organizations: organizations.length,
          social_accounts: socials.length,
        },
      });
    } catch (dbError) {
      await connection.rollback();
      connection.release();
      console.error("Database Transaction Error:", dbError);
      res
        .status(500)
        .json({ error: "Failed to save profile data to database." });
    }
  } catch (apiError) {
    // Handle 404 (not found) from 500 (API/network failure)
    if (apiError.message.toLowerCase().includes("not found")) { 
      return res.status(404).json({ error: apiError.message });
    }

    // Handle Rate Limit specific error
    if (apiError.isRateLimit) {
      // Convert UNIX timestamp (seconds) to local readable string, fallback to "later"
      const resetTime = apiError.resetAt
        ? new Date(apiError.resetAt * 1000).toLocaleTimeString()
        : "later";

      return res.status(429).json({
        error: `GitHub API rate limit exceeded. Please try again after ${resetTime}.`,
      });
    }

    console.error("GitHub API Error:", apiError.message);
    res.status(500).json({
      error: "Failed to fetch data from GitHub API. Try again later.",
    });
  }
}

// ROUTE 2: Get All Analyzed Profiles
// GET /api/profiles
export async function getAllProfiles(req, res) {
  try {
    const rows = await getAllProfilesFromDB();
    res.status(200).json(rows);
  } catch (error) {
    console.error("Fetch Profiles Error:", error);
    res.status(500).json({ error: "Failed to fetch profiles list." });
  }
}

// ROUTE 3: Get Single Full Profile
// GET /api/profiles/:username
export async function getProfile(req, res) {
  const {
    valid,
    reason,
    sanitized: username,
  } = validateUsername(req.params.username);
  if (!valid) {
    return res.status(400).json({ error: reason });
  }

  try {
    const profileData = await getProfileByUsername(username);
    if (!profileData) {
      return res.status(404).json({
        error: `Profile '${username}' not found. POST to /api/profiles/analyze first.`,
      });
    }

    res.status(200).json(profileData);
  } catch (error) {
    console.error("Fetch Profile Error:", error);
    res.status(500).json({ error: "Failed to fetch profile details." });
  }
}

// ROUTE 4: Delete a Profile
// DELETE /api/profiles/:username
export async function deleteProfile(req, res) {
  const {
    valid,
    reason,
    sanitized: username,
  } = validateUsername(req.params.username);
  if (!valid) {
    return res.status(400).json({ error: reason });
  }

  try {
    const result = await deleteProfileByUsername(username);
    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ error: `Profile '${username}' not found.` });
    }
    res
      .status(200)
      .json({ message: `Profile '${username}' deleted successfully.` });
  } catch (error) {
    console.error("Delete Profile Error:", error);
    res.status(500).json({ error: "Failed to delete profile." });
  }
}
