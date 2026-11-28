/**
 * Idempotently seed the 31 Season master records from the legacy frontend.
 *
 * Run from the backend directory:
 *   node prisma/seed-seasons.js --validate-only
 *   node prisma/seed-seasons.js --dry-run
 *   node prisma/seed-seasons.js
 *
 * Existing CMS publication state, soft-delete state, media fields, and date
 * fields are deliberately left untouched. New records are published by
 * default so the public season-number endpoint can resolve them immediately.
 */
import { PrismaClient } from "@prisma/client";
import { seasonMasterData } from "./season-master-data.js";

const args = new Set(process.argv.slice(2));
const validateOnly = args.has("--validate-only");
const dryRun = args.has("--dry-run");

function validateSeasonMasterData(records) {
  if (!Array.isArray(records) || records.length !== 31) {
    throw new Error(
      `Expected exactly 31 season records; received ${records?.length ?? "invalid data"}.`,
    );
  }

  const numberSet = new Set();
  const codeSet = new Set();
  const slugSet = new Set();

  for (const season of records) {
    if (!Number.isInteger(season.number) || season.number < 1) {
      throw new Error(`Invalid season number: ${season.number}`);
    }

    if (!Number.isInteger(season.year) || season.year < 2019) {
      throw new Error(`Invalid year for season ${season.number}.`);
    }

    for (const field of ["code", "name", "slug"]) {
      if (typeof season[field] !== "string" || !season[field].trim()) {
        throw new Error(
          `Season ${season.number} is missing a valid ${field}.`,
        );
      }
    }

    if (season.description !== null && typeof season.description !== "string") {
      throw new Error(
        `Season ${season.number} has an invalid description.`,
      );
    }

    if (numberSet.has(season.number)) {
      throw new Error(`Duplicate season number: ${season.number}`);
    }
    if (codeSet.has(season.code)) {
      throw new Error(`Duplicate season code: ${season.code}`);
    }
    if (slugSet.has(season.slug)) {
      throw new Error(`Duplicate season slug: ${season.slug}`);
    }

    numberSet.add(season.number);
    codeSet.add(season.code);
    slugSet.add(season.slug);
  }

  const expectedNumbers = Array.from({ length: 31 }, (_, index) => index + 1);
  const actualNumbers = [...numberSet].sort((a, b) => a - b);
  if (actualNumbers.some((number, index) => number !== expectedNumbers[index])) {
    throw new Error("Season numbers must be a complete sequence from 1 through 31.");
  }
}

function getMetadataChanges(existing, incoming) {
  const fields = ["year", "code", "name", "slug", "description"];
  return Object.fromEntries(
    fields
      .filter((field) => existing[field] !== incoming[field])
      .map((field) => [field, incoming[field]]),
  );
}

async function main() {
  validateSeasonMasterData(seasonMasterData);
  console.log(`Validated ${seasonMasterData.length} Season master records.`);

  if (validateOnly) {
    console.log("Validation only: no database connection or changes performed.");
    return;
  }

  // Allow `.env` loading when dotenv is installed, while also supporting
  // environments where DATABASE_URL is injected by the shell/deployment.
  try {
    await import("dotenv/config");
  } catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND") {
      throw error;
    }
  }

  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Run this script with your backend environment configured.",
    );
  }

  const prisma = new PrismaClient();

  try {
    const existingRows = await prisma.season.findMany({
      select: {
        id: true,
        number: true,
        year: true,
        code: true,
        name: true,
        slug: true,
        description: true,
        published: true,
        deletedAt: true,
      },
    });

    const existingByNumber = new Map(
      existingRows.map((season) => [season.number, season]),
    );

    // Fail before writing if an incoming unique code or slug is already
    // owned by a different season number.
    const incomingByCode = new Map(
      seasonMasterData.map((season) => [season.code, season.number]),
    );
    const incomingBySlug = new Map(
      seasonMasterData.map((season) => [season.slug, season.number]),
    );

    for (const existing of existingRows) {
      const codeOwner = incomingByCode.get(existing.code);
      if (codeOwner !== undefined && codeOwner !== existing.number) {
        throw new Error(
          `Unique code conflict: ${existing.code} belongs to database season ${existing.number}, but incoming data assigns it to season ${codeOwner}. No records were changed.`,
        );
      }

      const slugOwner = incomingBySlug.get(existing.slug);
      if (slugOwner !== undefined && slugOwner !== existing.number) {
        throw new Error(
          `Unique slug conflict: ${existing.slug} belongs to database season ${existing.number}, but incoming data assigns it to season ${slugOwner}. No records were changed.`,
        );
      }
    }

    const plan = seasonMasterData.map((incoming) => {
      const existing = existingByNumber.get(incoming.number);
      if (!existing) {
        return { action: "CREATE", incoming };
      }

      const changes = getMetadataChanges(existing, incoming);
      return {
        action: Object.keys(changes).length ? "UPDATE" : "UNCHANGED",
        incoming,
        existing,
        changes,
      };
    });

    const counts = {
      create: plan.filter((item) => item.action === "CREATE").length,
      update: plan.filter((item) => item.action === "UPDATE").length,
      unchanged: plan.filter((item) => item.action === "UNCHANGED").length,
      unpublished: existingRows.filter((item) => !item.published).length,
      softDeleted: existingRows.filter((item) => item.deletedAt !== null).length,
    };

    console.table(
      plan.map((item) => ({
        action: item.action,
        number: item.incoming.number,
        name: item.incoming.name,
        code: item.incoming.code,
        slug: item.incoming.slug,
      })),
    );

    console.log("Import summary:", counts);

    if (counts.unpublished || counts.softDeleted) {
      console.warn(
        "Existing unpublished or soft-deleted Seasons were detected. Their publication/deletion states will be preserved.",
      );
    }

    if (dryRun) {
      console.log("Dry run complete: no database records were changed.");
      return;
    }

    // Apply only the required row writes directly. Avoid Prisma interactive
    // transactions here: when this script runs against a pooled Neon
    // connection, a callback-scoped transaction can become unavailable and
    // produce "Transaction not found" errors. Each create/update is atomic
    // on its own, and this import is safe to rerun if execution is interrupted.
    let created = 0;
    let updated = 0;
    let unchanged = 0;

    for (const item of plan) {
      if (item.action === "CREATE") {
        await prisma.season.create({
          data: {
            ...item.incoming,
            published: true,
          },
        });
        created += 1;
        continue;
      }

      if (item.action === "UPDATE") {
        await prisma.season.update({
          where: { id: item.existing.id },
          data: item.changes,
        });
        updated += 1;
        continue;
      }

      unchanged += 1;
    }

    const result = { created, updated, unchanged };
    console.log("Season master data import completed:", result);
    console.log(
      "Existing publication state, deletedAt, media fields, intro, startDate, and endDate were preserved.",
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Season master data import failed:", error.message);
  process.exitCode = 1;
});
