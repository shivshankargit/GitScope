import { Octokit } from "@octokit/core";
import dotenv from "dotenv";

dotenv.config();

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

const USER_PROFILE_QUERY = `
  query GetUserProfile($username: String!) {
    user(login: $username) {

      databaseId
      login
      name
      bio
      pronouns
      email
      avatarUrl
      twitterUsername
      company
      location
      websiteUrl
      isHireable
      createdAt
      gists { totalCount }
      status {
        message
        emoji
      }
      followers { totalCount }
      following  { totalCount }
      socialAccounts(first: 10) {
        nodes {
          provider
          url
        }
      }
      organizations(first: 10) {
        nodes {
          login
          name
          avatarUrl
          description
        }
      }

      # Contributions
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
      }

      # Top 20 Repos ordered by stars
      repositories(first: 20, ownerAffiliations: OWNER, orderBy: { field: STARGAZERS, direction: DESC }) {
        totalCount
        nodes {
          databaseId
          name
          nameWithOwner
          description
          stargazerCount
          forkCount
          watchers { totalCount }
          diskUsage
          isFork
          isArchived
          createdAt
          pushedAt
          url
          homepageUrl
          primaryLanguage { name }
          licenseInfo { name }
          issues(states: OPEN) { totalCount }
          object(expression: "HEAD:README.md") {
            id
          }
          workflowFiles: object(expression: "HEAD:.github/workflows") {
            id
          }
          repositoryTopics(first: 10) {
            nodes {
              topic { name }
            }
          }
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node { name }
            }
          }
        }
      }

    }
  }
`;

// Fetch GitHub user profile data via GraphQL API
export async function fetchGitHubProfile(username) {
  try {
    const response = await octokit.graphql(USER_PROFILE_QUERY, { username });
    const user = response.user;
    const contributions = user.contributionsCollection;

    // 1. Repositories + Language aggregation
    let totalStars = 0;
    let totalForks = 0;
    let lastActivePushedAt = null;


    const languagesMap = new Map();

    const parsedRepos = user.repositories.nodes.map((repo) => {
      totalStars += repo.stargazerCount;
      totalForks += repo.forkCount;

      // Derive last_active_at from the most recently pushed repo
      if (
        !lastActivePushedAt ||
        new Date(repo.pushedAt) > new Date(lastActivePushedAt)
      ) {
        lastActivePushedAt = repo.pushedAt;
      }

      // Aggregate language bytes + repo count per language
      repo.languages.edges.forEach(({ node, size }) => {
        const current = languagesMap.get(node.name) || {
          byte_count: 0,
          repo_count: 0,
        };
        languagesMap.set(node.name, {
          byte_count: current.byte_count + size,
          repo_count: current.repo_count + 1,
        });
      });

      // Extract topics as an array of strings
      const topics = repo.repositoryTopics.nodes.map((t) => t.topic.name);

      return {
        id: repo.databaseId, // BIGINT — integer ID
        repo_name: repo.name,
        full_name: repo.nameWithOwner,
        description: repo.description,
        primary_language: repo.primaryLanguage?.name || null,
        topics: JSON.stringify(topics), // JSON column
        license: repo.licenseInfo?.name || null,
        homepage_url: repo.homepageUrl || null,
        repo_url: repo.url,
        stars_count: repo.stargazerCount,
        forks_count: repo.forkCount,
        watchers_count: repo.watchers.totalCount,
        open_issues_count: repo.issues.totalCount, 
        repo_size_kb: repo.diskUsage,
        is_fork: repo.isFork,
        is_archived: repo.isArchived,
        has_readme: repo.object !== null, 
        has_actions: repo.workflowFiles !== null, 
        repo_created_at: repo.createdAt,
        last_pushed_at: repo.pushedAt,
      };
    });

    // 2. Language percentage + repo_count
    const totalBytes = Array.from(languagesMap.values()).reduce(
      (sum, { byte_count }) => sum + byte_count,
      0,
    );

    const aggregatedLanguages = Array.from(
      languagesMap,
      ([language_name, { byte_count, repo_count }]) => ({
        language_name,
        byte_count,
        repo_count,
        percentage:
          totalBytes > 0
            ? parseFloat(((byte_count / totalBytes) * 100).toFixed(2))
            : 0.0,
      }),
    );

    // 3. Derived user metrics
    const repoCount = user.repositories.nodes.length;
    const avgStars =
      repoCount > 0 ? parseFloat((totalStars / repoCount).toFixed(2)) : 0.0;

    const followerCount = user.followers.totalCount;
    const followingCount = user.following.totalCount;
    const followerFollowingRatio =
      followingCount > 0
        ? parseFloat((followerCount / followingCount).toFixed(2))
        : followerCount;

    // 4. Daily contribution activity (365 days)
    const activityDays = [];
    contributions.contributionCalendar.weeks.forEach((week) => {
      week.contributionDays.forEach((day) => {
        activityDays.push({
          activity_date: day.date,
          contribution_count: day.contributionCount,
        });
      });
    });

    // 5. Organizations
    // GitHub GraphQL API returns organizations as nodes with login, name, avatarUrl, description
    const parsedOrgs = user.organizations.nodes.map((org) => ({
      org_login: org.login,
      org_name: org.name,
      org_avatar_url: org.avatarUrl,
      org_description: org.description,
    }));

    // 6. Return fully structured object
    return {
      userData: {
        id: user.databaseId, // BIGINT — integer not Base64
        username: user.login,
        name: user.name,
        bio: user.bio,
        pronouns: user.pronouns,
        email: user.email,
        avatar_url: user.avatarUrl,
        twitter_username: user.twitterUsername,
        company: user.company,
        location: user.location,
        website_url: user.websiteUrl,
        hireable: user.isHireable,
        status_text: user.status?.message || null,
        status_emoji: user.status?.emoji || null,
        public_repos_count: user.repositories.totalCount, 
        public_gists_count: user.gists.totalCount, 
        followers_count: followerCount,
        following_count: followingCount,
        follower_following_ratio: followerFollowingRatio,
        total_contributions:
          contributions.contributionCalendar.totalContributions,
        total_commits: contributions.totalCommitContributions,
        total_prs: contributions.totalPullRequestContributions,
        total_issues: contributions.totalIssueContributions,
        total_reviews: contributions.totalPullRequestReviewContributions,
        total_stars_received: totalStars,
        total_forks_received: totalForks,
        avg_stars_per_repo: avgStars,
        github_created_at: user.createdAt, 
        last_active_at: lastActivePushedAt, // derived from repos
      },
      repositories: parsedRepos,
      languages: aggregatedLanguages,
      socials: user.socialAccounts.nodes,
      organizations: parsedOrgs, 
      activityDays, // daily contribution rows
    };
  } catch (error) {
    if (error.errors?.[0]?.type === "NOT_FOUND") {
      throw new Error(`GitHub user '${username}' not found.`);
    }

    // Check for Rate Limit Exception
    const isRateLimited =
      error.errors?.[0]?.type === "RATE_LIMITED" ||
      (error.status === 403 &&
        error.response?.headers?.["x-ratelimit-remaining"] === "0");

    if (isRateLimited) {
      const customErr = new Error("GitHub API rate limit exceeded.");
      customErr.isRateLimit = true;
      // GitHub provides the reset time as a UNIX timestamp in seconds
      customErr.resetAt = error.response?.headers?.["x-ratelimit-reset"];
      throw customErr;
    }

    console.error("GraphQL Fetch Error:", error.message);
    throw new Error("Failed to fetch data from GitHub API.");
  }
}
