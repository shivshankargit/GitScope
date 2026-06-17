import pool from "../config/db.js";
import { formatDBDate } from "../helpers/validators.js";

// Check last sync timestamp for cache logic
export async function getSyncedAt(username) {
  const [existing] = await pool.query(
    `SELECT synced_at FROM users WHERE username = ?`,
    [username],
  );
  return existing;
}

// Insert / Update Core User
export async function upsertUser(connection, userData) {
  const userQuery = `
                INSERT INTO users (
                    id, username, name, bio, pronouns, email, avatar_url, twitter_username,
                    company, location, website_url, hireable, status_text, status_emoji,
                    public_repos_count, public_gists_count, followers_count, following_count,
                    total_contributions, total_commits, total_prs, total_issues, total_reviews,
                    total_stars_received, total_forks_received, avg_stars_per_repo,
                    follower_following_ratio, github_created_at, last_active_at
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )
                ON DUPLICATE KEY UPDATE
                    name                    = VALUES(name),
                    bio                     = VALUES(bio),
                    pronouns                = VALUES(pronouns),
                    email                   = VALUES(email),
                    avatar_url              = VALUES(avatar_url),
                    twitter_username        = VALUES(twitter_username),
                    company                 = VALUES(company),
                    location                = VALUES(location),
                    website_url             = VALUES(website_url),
                    hireable                = VALUES(hireable),
                    status_text             = VALUES(status_text),
                    status_emoji            = VALUES(status_emoji),
                    public_repos_count      = VALUES(public_repos_count),
                    public_gists_count      = VALUES(public_gists_count),
                    followers_count         = VALUES(followers_count),
                    following_count         = VALUES(following_count),
                    follower_following_ratio = VALUES(follower_following_ratio),
                    total_contributions     = VALUES(total_contributions),
                    total_commits           = VALUES(total_commits),
                    total_prs               = VALUES(total_prs),
                    total_issues            = VALUES(total_issues),
                    total_reviews           = VALUES(total_reviews),
                    total_stars_received    = VALUES(total_stars_received),
                    total_forks_received    = VALUES(total_forks_received),
                    avg_stars_per_repo      = VALUES(avg_stars_per_repo),
                    last_active_at          = VALUES(last_active_at),
                    synced_at               = CURRENT_TIMESTAMP;
            `;
  const userValues = [
    userData.id,
    userData.username,
    userData.name,
    userData.bio,
    userData.pronouns,
    userData.email,
    userData.avatar_url,
    userData.twitter_username,
    userData.company,
    userData.location,
    userData.website_url,
    userData.hireable,
    userData.status_text,
    userData.status_emoji,
    userData.public_repos_count,
    userData.public_gists_count,
    userData.followers_count,
    userData.following_count,
    userData.total_contributions,
    userData.total_commits,
    userData.total_prs,
    userData.total_issues,
    userData.total_reviews,
    userData.total_stars_received,
    userData.total_forks_received,
    userData.avg_stars_per_repo,
    userData.follower_following_ratio,
    formatDBDate(userData.github_created_at),
    formatDBDate(userData.last_active_at),
  ];
  await connection.execute(userQuery, userValues);
}

// Refresh Repositories
export async function refreshRepositories(connection, userId, repositories) {
  await connection.execute(`DELETE FROM repositories WHERE user_id = ?`, [
    userId,
  ]);
  if (repositories.length > 0) {
    const repoQuery = `
                    INSERT INTO repositories (
                        id, user_id, repo_name, full_name, description, primary_language,
                        topics, license, homepage_url, repo_url, stars_count, forks_count,
                        watchers_count, open_issues_count, repo_size_kb, is_fork, is_archived,
                        has_readme, has_actions, repo_created_at, last_pushed_at
                    ) VALUES ?
                `;
    const repoValues = repositories.map((repo) => [
      repo.id,
      userId,
      repo.repo_name,
      repo.full_name,
      repo.description,
      repo.primary_language,
      repo.topics,
      repo.license,
      repo.homepage_url,
      repo.repo_url,
      repo.stars_count,
      repo.forks_count,
      repo.watchers_count,
      repo.open_issues_count,
      repo.repo_size_kb,
      repo.is_fork,
      repo.is_archived,
      repo.has_readme,
      repo.has_actions,
      formatDBDate(repo.repo_created_at), // Ensure date is in correct format for MySQL
      formatDBDate(repo.last_pushed_at),
    ]);
    await connection.query(repoQuery, [repoValues]);
  }
}

// Refresh Language Tech Stack
export async function refreshLanguages(connection, userId, languages) {
  await connection.execute(`DELETE FROM user_languages WHERE user_id = ?`, [
    userId,
  ]);
  if (languages.length > 0) {
    const langQuery = `
                    INSERT INTO user_languages (user_id, language_name, byte_count, percentage, repo_count)
                    VALUES ?
                `;
    const langValues = languages.map((lang) => [
      userId,
      lang.language_name,
      lang.byte_count,
      lang.percentage,
      lang.repo_count,
    ]);
    await connection.query(langQuery, [langValues]);
  }
}

// Refresh Contribution Heatmap
// Only store days with actual contributions — saves space
export async function refreshActivity(connection, userId, activeDays) {
  await connection.execute(
    `DELETE FROM contribution_activity WHERE user_id = ?`,
    [userId],
  );
  if (activeDays.length > 0) {
    const activityQuery = `
                    INSERT INTO contribution_activity (user_id, activity_date, contribution_count)
                    VALUES ?
                `;
    const activityValues = activeDays.map((day) => [
      userId,
      formatDBDate(day.activity_date),
      day.contribution_count,
    ]);
    await connection.query(activityQuery, [activityValues]);
  }
}

// Refresh Social Accounts
export async function refreshSocials(connection, userId, socials) {
  await connection.execute(
    `DELETE FROM user_social_accounts WHERE user_id = ?`,
    [userId],
  );
  if (socials.length > 0) {
    const socialQuery = `
                    INSERT INTO user_social_accounts (user_id, provider, url)
                    VALUES ?
                `;
    const socialValues = socials.map((s) => [userId, s.provider, s.url]);
    await connection.query(socialQuery, [socialValues]);
  }
}

// Refresh Organizations
export async function refreshOrganizations(connection, userId, organizations) {
  await connection.execute(
    `DELETE FROM user_organizations WHERE user_id = ?`,
    [userId],
  );
  if (organizations.length > 0) {
    const orgQuery = `
                    INSERT INTO user_organizations (user_id, org_login, org_name, org_avatar_url, org_description)
                    VALUES ?
                `;
    const orgValues = organizations.map((o) => [
      userId,
      o.org_login,
      o.org_name,
      o.org_avatar_url,
      o.org_description,
    ]);
    await connection.query(orgQuery, [orgValues]);
  }
}

// Get All Analyzed Profiles (summary list)
export async function getAllProfiles() {
  const [rows] = await pool.query(`
            SELECT
                id, username, name, avatar_url,
                public_repos_count, followers_count,
                total_stars_received, synced_at
            FROM users
            ORDER BY total_stars_received DESC
        `);
  return rows;
}

// Get Single Full Profile + all related data
export async function getProfileByUsername(username) {
  const [userRows] = await pool.query(
    `SELECT * FROM users WHERE username = ?`,
    [username],
  );
  if (userRows.length === 0) {
    return null;
  }
  const user = userRows[0];

  // Fetch all related data in parallel for speed
  const [repos, languages, activity, socials, orgs] = await Promise.all([
    pool.query(
      `SELECT * FROM repositories WHERE user_id = ? ORDER BY stars_count DESC`,
      [user.id],
    ),
    pool.query(
      `SELECT * FROM user_languages WHERE user_id = ? ORDER BY byte_count DESC`,
      [user.id],
    ),
    // Fetch last 30 days of contribution activity for heatmap
    pool.query(
      `SELECT activity_date, contribution_count
                 FROM contribution_activity
                 WHERE user_id = ? AND activity_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                 ORDER BY activity_date ASC`,
      [user.id],
    ),
    pool.query(
      `SELECT provider, url FROM user_social_accounts WHERE user_id = ?`,
      [user.id],
    ),
    pool.query(
      `SELECT org_login, org_name, org_avatar_url, org_description FROM user_organizations WHERE user_id = ?`,
      [user.id],
    ),
  ]);

  return {
    profile: user,
    top_repositories: repos[0],
    tech_stack: languages[0],
    last_30_days_activity: activity[0],
    social_accounts: socials[0],
    organizations: orgs[0],
  };
}

// Delete a Profile
// Cascades to all child tables via FK ON DELETE CASCADE
export async function deleteProfileByUsername(username) {
  const [result] = await pool.query(`DELETE FROM users WHERE username = ?`, [
    username,
  ]);
  return result;
}
