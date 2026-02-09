import fs from "fs";
import dotenv from "dotenv";

dotenv.config({ path: "./.env.local" });

const REGISTRY_PATH = "./data/registry.json";
const MESSAGES_PATH = "./data/messages.txt";

const token = process.env.GITHUB_TOKEN;
const org = process.env.GH_ORG || "GoodDollar";
const projectNumber = Number(process.env.GH_PROJECT_NUMBER || 5);

if (!token) {
  console.error("Missing GITHUB_TOKEN env var.");
  process.exit(1);
}

const query = `query ($org: String!, $number: Int!) {
  organization(login: $org) {
    projectV2(number: $number) {
      items(first: 100) {
        nodes {
          content {
            ... on Issue {
              id
              number
              title
              url
              labels(first: 20) {
                nodes {
                  name
                }
              }
            }
          }
          fieldValues(first: 20) {
            nodes {
              ... on ProjectV2ItemFieldSingleSelectValue {
                field {
                  ... on ProjectV2SingleSelectField {
                    name
                  }
                }
                name
              }
            }
          }
        }
      }
    }
  }
}`;

const registry = fs.existsSync(REGISTRY_PATH)
  ? JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf8"))
  : { kv: {} };

if (!registry.kv || typeof registry.kv !== "object") {
  registry.kv = {};
}

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ query, variables: { org, number: projectNumber } }),
});

const payload = await res.json();
const nodes = payload?.data?.organization?.projectV2?.items?.nodes || [];

let todoText = "";
let changeText = "";
let todoCount = 0;
let changeCount = 0;

const tierRewards = {
  Basic: "$25 | 250,000 G$",
  Common: "$50 | 500,000 G$",
  Rare: "$150 | 1,500,000 G$",
  Epic: "$250 | 2,500,000 G$",
  Mythic: "$350 | 3,500,000 G$",
  Legendary: "$450 | 4,500,000 G$",
};

const tierEmojis = {
  Basic: "🟢",
  Common: "🔵",
  Rare: "🟣",
  Epic: "🟠",
  Mythic: "🔴",
  Legendary: "🟡",
};

for (const item of nodes) {
  const issue = item?.content;
  if (!issue || !issue.id) continue;

  let status = "";
  const fvs = item?.fieldValues?.nodes || [];
  for (const fv of fvs) {
    if (fv?.field?.name === "Status") {
      status = fv?.name || "";
      break;
    }
  }
  if (!status) continue;

  const labelNodes = issue?.labels?.nodes || [];
  let bountiesLabel = "";
  for (const label of labelNodes) {
    const name = label?.name || "";
    if (name.includes("GoodBounties")) {
      bountiesLabel = name;
      break;
    }
  }
  let tier = "Basic";
  if (bountiesLabel) {
    const parts = bountiesLabel.split("-").map((p) => p.trim());
    tier = parts[parts.length - 1] || "Basic";
  }
  const reward = tierRewards[tier] || "";
  const labelText = reward
    ? `Bounty tier - ${tier} | ${reward}`
    : `Bounty tier - ${tier}`;

  const prev = registry.kv[issue.id];
  const prevStatus = typeof prev === "string" ? prev : prev?.status || "";
  const labelNames = labelNodes.map((label) => label?.name).filter(Boolean);
  if (!prev && status === "Ready-For-Assignment") {
    todoCount += 1;
    const rewardDisplay = reward ? reward.replace(" | ", " / ") : "";
    const tierEmoji = tierEmojis[tier] || "🟡";
    const tierLine = rewardDisplay
      ? `${tierEmoji} ${tier} — ${rewardDisplay}`
      : `${tierEmoji} ${tier}`;
    todoText += `${tierLine}\n#${issue.number} ${issue.title}\n🔗 ${issue.url}\n\n`;
  } else if (prevStatus && prevStatus !== status) {
    changeCount += 1;
    changeText += `• #${issue.number} ${issue.title} — ${prevStatus} → ${status} [${labelText}]\n  ${issue.url}\n`;
  }

  registry.kv[issue.id] = {
    status,
    title: issue.title || "",
    labels: labelNames,
  };
}

if (todoCount || changeCount) {
  const now = new Date();
  const stamp = now.toISOString();
  const updatedDate = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  let message = "";
  if (todoCount) {
    message += `🧩 GoodDollar Bounties — Open for Pickup\nUpdated: ${updatedDate}\n\n${todoText.trimEnd()}\n`;
  }
  if (changeCount) {
    message += `${message ? "\n" : ""}Status changes (${stamp}):\n${changeText}`;
  }
  fs.appendFileSync(MESSAGES_PATH, `${message}\n`);
  console.log(message);
} else {
  console.log("No updates.");
}

fs.writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2));
