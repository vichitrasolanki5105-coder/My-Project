const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const {
  hasAtlasCredentials,
  getAtlasRoot,
  listAtlasGroups,
  listAtlasOrgs,
  listGroupClusters,
  listGroupAccessList,
  syncCurrentIpToAtlasAccessList,
} = require("../services/atlasService");
const { connectDB, isDBConnected, closeDB } = require("../config/db");

async function runAtlasAuthTest() {
  console.log("Testing MongoDB Atlas Administration API (HTTP Digest Auth)...");

  if (!hasAtlasCredentials()) {
    console.error(
      "Atlas API auth test SKIPPED/FAILED: ATLAS_PUBLIC_KEY and ATLAS_PRIVATE_KEY are not configured in backend/.env."
    );
    process.exit(1);
  }

  const results = {
    root: false,
    groups: false,
    orgs: false,
    clusters: false,
    accessList: false,
  };

  try {
    const rootData = await getAtlasRoot();
    results.root = true;
    console.log("1. GET /api/atlas/v2 (Root): OK", {
      appName: rootData?.appName,
      build: rootData?.build,
      apiKeyRolesCount: Array.isArray(rootData?.apiKey?.roles)
        ? rootData.apiKey.roles.length
        : undefined,
    });

    const groupsData = await listAtlasGroups();
    const groups = Array.isArray(groupsData?.results) ? groupsData.results : [];
    results.groups = true;
    console.log(`2. GET /api/atlas/v2/groups: OK (${groups.length} project(s) visible)`);

    try {
      const orgsData = await listAtlasOrgs();
      const orgs = Array.isArray(orgsData?.results) ? orgsData.results : [];
      results.orgs = true;
      console.log(`3. GET /api/atlas/v2/orgs: OK (${orgs.length} org(s) visible)`);
    } catch (err) {
      console.warn(
        `3. GET /api/atlas/v2/orgs: ${err.statusCode || "ERR"} - ${err.message}`
      );
    }

    if (groups.length > 0) {
      const firstGroupId = groups[0].id;
      const firstGroupName = groups[0].name;

      try {
        const clustersData = await listGroupClusters(firstGroupId);
        const clusters = Array.isArray(clustersData?.results)
          ? clustersData.results
          : [];
        results.clusters = true;
        console.log(
          `4. GET /api/atlas/v2/groups/${firstGroupId}/clusters (${firstGroupName}): OK (${clusters.length} cluster(s))`
        );
      } catch (err) {
        console.warn(
          `4. GET /api/atlas/v2/groups/${firstGroupId}/clusters: ${err.statusCode || "ERR"} - ${err.message}`
        );
      }

      try {
        const accessData = await listGroupAccessList(firstGroupId);
        const entries = Array.isArray(accessData?.results)
          ? accessData.results
          : [];
        results.accessList = true;
        console.log(
          `5. GET /api/atlas/v2/groups/${firstGroupId}/accessList: OK (${entries.length} access list entry/entries)`
        );
      } catch (err) {
        console.warn(
          `5. GET /api/atlas/v2/groups/${firstGroupId}/accessList: ${err.statusCode || "ERR"} - ${err.message}`
        );
      }
    } else {
      console.log("4-5. Skipping project-scoped endpoints: no projects returned.");
    }

    try {
      const syncResult = await syncCurrentIpToAtlasAccessList({ force: true });
      console.log("6. Atlas temporary IP sync:", syncResult);
    } catch (err) {
      console.warn(
        `6. Atlas temporary IP sync failed [${err.code || "ERR"} | status ${
          err.statusCode || "N/A"
        }]: ${err.message}`
      );
    }

    const dbOk = await connectDB();
    console.log("7. MongoDB (MONGO_URI) connection:", dbOk && isDBConnected() ? "CONNECTED" : "FAILED");
    await closeDB();

    console.log("Summary:", results);
    process.exit(dbOk ? 0 : 1);
  } catch (err) {
    console.error(
      `MongoDB Atlas API authentication FAILED [${err.code || "ERR"} | status ${
        err.statusCode || "N/A"
      }]: ${err.message}`
    );
    process.exit(1);
  }
}

runAtlasAuthTest();
