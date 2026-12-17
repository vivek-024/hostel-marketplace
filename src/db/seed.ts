import crypto from "node:crypto";
import { getDb } from "./client";
import { hashPassword } from "../lib/auth";

export async function seedDatabase(): Promise<{
  usersCreated: number;
  listingsCreated: number;
}> {
  const db = await getDb();

  const existingUsers = await db.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM users"
  );
  if (Number(existingUsers.rows[0]?.count ?? "0") > 0) {
    return { usersCreated: 0, listingsCreated: 0 };
  }

  const demoUsers = [
    {
      id: crypto.randomUUID(),
      name: "Aarav Sharma",
      email: "aarav.demo@campus.example.edu",
      campus: "Engineering Quad",
      hostelBlock: "Hostel B (Banyan)",
      roomLabel: "B-214",
      contactHandle: "@aarav_b214 (Campus Chat)",
    },
    {
      id: crypto.randomUUID(),
      name: "Meera Nair",
      email: "meera.demo@campus.example.edu",
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      roomLabel: "A-108",
      contactHandle: "@meera_cedar (Campus Chat)",
    },
    {
      id: crypto.randomUUID(),
      name: "Rohan Verma",
      email: "rohan.demo@campus.example.edu",
      campus: "South Campus",
      hostelBlock: "Hostel D (Oak)",
      roomLabel: "D-305",
      contactHandle: "@rohan_oak (Campus Chat)",
    },
  ];

  const demoPassHash = hashPassword("CampusDemo#2026");

  for (const user of demoUsers) {
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, campus, hostel_block, room_label, contact_handle)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        user.id,
        user.name,
        user.email,
        demoPassHash,
        user.campus,
        user.hostelBlock,
        user.roomLabel,
        user.contactHandle,
      ]
    );
  }

  const sampleListings = [
    {
      ownerId: demoUsers[0].id,
      title: "Casio fx-991EX Classwiz Scientific Calculator",
      description:
        "Used for two semesters of engineering math and signals. Crisp solar + battery display, original slide cover included, no scratches on keys.",
      listingType: "sell",
      category: "electronics",
      condition: "like_new",
      priceInr: 650,
      depositInr: 0,
      rentalPeriod: null,
      campus: "Engineering Quad",
      hostelBlock: "Hostel B (Banyan)",
      pickupSpot: "Hostel B Mess Porch",
      status: "available",
      imageUrl: "/images/samples/calculator.svg",
      tags: ["calculator", "casio", "exam", "engineering"],
    },
    {
      ownerId: demoUsers[1].id,
      title: "Warm LED Architect Desk Lamp (Clamp + Base)",
      description:
        "Three brightness modes with warm eye-care light for late-night study sessions. Works via USB-C power bank or wall adapter.",
      listingType: "sell",
      category: "furniture",
      condition: "good",
      priceInr: 420,
      depositInr: 0,
      rentalPeriod: null,
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      pickupSpot: "Cedar Common Room",
      status: "available",
      imageUrl: "/images/samples/desk-lamp.svg",
      tags: ["lamp", "study", "desk", "usb-c"],
    },
    {
      ownerId: demoUsers[2].id,
      title: "1.5L Stainless Steel Electric Kettle (Semester Rent)",
      description:
        "Boils water in 3 minutes for tea, coffee, or midnight noodles. Renting out for the full semester before internship travel; deposit refunded on return.",
      listingType: "rent",
      category: "appliances",
      condition: "like_new",
      priceInr: 180,
      depositInr: 400,
      rentalPeriod: "month",
      campus: "South Campus",
      hostelBlock: "Hostel D (Oak)",
      pickupSpot: "Oak Lobby Security Desk",
      status: "available",
      imageUrl: "/images/samples/electric-kettle.svg",
      tags: ["kettle", "appliance", "hostel", "rent"],
    },
    {
      ownerId: demoUsers[0].id,
      title: "Single-Speed Campus Commuter Bicycle + Lock",
      description:
        "Smooth brakes and recently oiled chain. Great for getting from Hostel B to the Lecture Complex in 4 minutes. Includes heavy U-lock.",
      listingType: "rent",
      category: "cycles",
      condition: "good",
      priceInr: 350,
      depositInr: 800,
      rentalPeriod: "month",
      campus: "Engineering Quad",
      hostelBlock: "Hostel B (Banyan)",
      pickupSpot: "Hostel B Cycle Stand",
      status: "available",
      imageUrl: "/images/samples/bicycle.svg",
      tags: ["cycle", "bicycle", "commute", "lock"],
    },
    {
      ownerId: demoUsers[1].id,
      title: "2nd Year CS Algorithms & OS Textbook Bundle",
      description:
        "Graduating senior passing on clean textbooks with sticky-tabbed exam chapters. Free to any junior who needs them this semester.",
      listingType: "free",
      category: "books",
      condition: "good",
      priceInr: 0,
      depositInr: 0,
      rentalPeriod: null,
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      pickupSpot: "Central Library Steps",
      status: "available",
      imageUrl: "/images/samples/textbooks.svg",
      tags: ["books", "cs", "algorithms", "free"],
    },
    {
      ownerId: demoUsers[2].id,
      title: "Ergonomic Mesh Study Chair with Lumbar Support",
      description:
        "Adjustable height and smooth wheels. Moving out to off-campus housing next week so letting it go at a fair student price.",
      listingType: "sell",
      category: "furniture",
      condition: "good",
      priceInr: 2200,
      depositInr: 0,
      rentalPeriod: null,
      campus: "South Campus",
      hostelBlock: "Hostel D (Oak)",
      pickupSpot: "Hostel D Main Gate",
      status: "available",
      imageUrl: "/images/samples/study-chair.svg",
      tags: ["chair", "ergonomic", "furniture", "room"],
    },
    {
      ownerId: demoUsers[0].id,
      title: "45L Dorm Mini Fridge (Low-Noise Compressor)",
      description:
        "Fits neatly under a hostel study desk. Keeps drinks, fruit, and cold brew chilled quietly overnight.",
      listingType: "rent",
      category: "appliances",
      condition: "like_new",
      priceInr: 550,
      depositInr: 1500,
      rentalPeriod: "month",
      campus: "Engineering Quad",
      hostelBlock: "Hostel B (Banyan)",
      pickupSpot: "Hostel B Ground Lift",
      status: "reserved",
      imageUrl: "/images/samples/mini-fridge.svg",
      tags: ["fridge", "cooling", "appliance", "dorm"],
    },
    {
      ownerId: demoUsers[1].id,
      title: "Acoustic Guitar + Padded Gig Bag & Extra Strings",
      description:
        "Warm spruce tone, great for hostel jam nights. Looking to pass it on with a tuner clip and spare phosphor-bronze strings.",
      listingType: "sell",
      category: "sports",
      condition: "like_new",
      priceInr: 3100,
      depositInr: 0,
      rentalPeriod: null,
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      pickupSpot: "Student Activity Center",
      status: "available",
      imageUrl: "/images/samples/guitar.svg",
      tags: ["guitar", "music", "acoustic", "hobby"],
    },
  ];

  for (const item of sampleListings) {
    await db.query(
      `INSERT INTO listings (
         id, owner_id, title, description, listing_type, category, condition,
         price_inr, deposit_inr, rental_period, campus, hostel_block, pickup_spot,
         status, image_url, tags
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        crypto.randomUUID(),
        item.ownerId,
        item.title,
        item.description,
        item.listingType,
        item.category,
        item.condition,
        item.priceInr,
        item.depositInr,
        item.rentalPeriod,
        item.campus,
        item.hostelBlock,
        item.pickupSpot,
        item.status,
        item.imageUrl,
        item.tags,
      ]
    );
  }

  return {
    usersCreated: demoUsers.length,
    listingsCreated: sampleListings.length,
  };
}

if (require.main === module) {
  seedDatabase()
    .then((res) => {
      console.log("Seed completed:", res);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
