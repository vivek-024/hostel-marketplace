import crypto from "node:crypto";
import { getDb } from "./client";
import { hashPassword } from "../lib/auth";

export async function seedDatabase(): Promise<{
  usersCreated: number;
  listingsCreated: number;
}> {
  const db = await getDb();

  const demoUsers = [
    {
      id: "11111111-1111-4111-8111-111111111101",
      name: "Aarav Sharma",
      email: "aarav.demo@campus.example.edu",
      campus: "Engineering Quad",
      hostelBlock: "Hostel B (Banyan)",
      roomLabel: "B-214",
      contactHandle: "@aarav_b214 (Campus Chat)",
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      name: "Meera Nair",
      email: "meera.demo@campus.example.edu",
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      roomLabel: "A-108",
      contactHandle: "@meera_cedar (Campus Chat)",
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      name: "Rohan Verma",
      email: "rohan.demo@campus.example.edu",
      campus: "South Campus",
      hostelBlock: "Hostel D (Oak)",
      roomLabel: "D-305",
      contactHandle: "@rohan_oak (Campus Chat)",
    },
  ];

  const demoPassHash = hashPassword("CampusDemo#2026");
  let usersCreated = 0;

  const resolvedUserIds: Record<string, string> = {};
  for (const user of demoUsers) {
    const existing = await db.query<{ id: string }>(
      "SELECT id FROM users WHERE email = $1 LIMIT 1",
      [user.email]
    );
    if (existing.rows[0]) {
      resolvedUserIds[user.email] = existing.rows[0].id;
    } else {
      await db.query(
        `INSERT INTO users (id, name, email, password_hash, role, campus, hostel_block, room_label, contact_handle)
         VALUES ($1, $2, $3, $4, 'student', $5, $6, $7, $8)`,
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
      resolvedUserIds[user.email] = user.id;
      usersCreated += 1;
    }
  }

  const u1 = resolvedUserIds[demoUsers[0].email];
  const u2 = resolvedUserIds[demoUsers[1].email];
  const u3 = resolvedUserIds[demoUsers[2].email];

  const sampleListings = [
    {
      ownerId: u1,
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
      imageUrl: "/images/items/calculator.jpg",
      tags: ["calculator", "casio", "exam", "engineering"],
    },
    {
      ownerId: u2,
      title: "Brass & Wood Architect Study Desk Lamp",
      description:
        "Warm focused reading light with adjustable arm for late-night exam prep. Heavy wooden base stays steady on narrow hostel study tables.",
      listingType: "sell",
      category: "furniture",
      condition: "good",
      priceInr: 480,
      depositInr: 0,
      rentalPeriod: null,
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      pickupSpot: "Cedar Common Room",
      status: "available",
      imageUrl: "/images/items/desk-lamp.jpg",
      tags: ["lamp", "study", "desk", "lighting"],
    },
    {
      ownerId: u3,
      title: "Philips 1.5L Electric Kettle (Semester Rent)",
      description:
        "Fast-boil electric kettle with water-level indicator and auto shut-off for tea, coffee, or midnight noodles. Refundable deposit returned at checkout.",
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
      imageUrl: "/images/items/electric-kettle.jpg",
      tags: ["kettle", "appliance", "hostel", "rent"],
    },
    {
      ownerId: u1,
      title: "Campus Trail & Commuter Bicycle + Lock",
      description:
        "Well-maintained geared bicycle with front suspension and mudguard. Great for quick rides between Hostel B, labs, and the sports complex.",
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
      imageUrl: "/images/items/bicycle.jpg",
      tags: ["cycle", "bicycle", "commute", "lock"],
    },
    {
      ownerId: u2,
      title: "Reference Textbooks Bundle (Free for Juniors)",
      description:
        "Clean reference books from completed semesters. Passing them on free to anyone in North Campus who wants extra study material.",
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
      imageUrl: "/images/items/textbooks.jpg",
      tags: ["books", "textbooks", "study", "free"],
    },
    {
      ownerId: u3,
      title: "Ergonomic Swivel Study Chair with Armrests",
      description:
        "Adjustable-height cushioned hostel study chair with smooth 5-wheel base. Comfortable for 6-hour coding and thesis sessions.",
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
      imageUrl: "/images/items/study-chair.jpg",
      tags: ["chair", "ergonomic", "furniture", "room"],
    },
    {
      ownerId: u1,
      title: "Compact Dorm Refrigerator (Double-Door)",
      description:
        "Quiet compact fridge with top freezer compartment. Ideal for storing milk, fruit, cold water, and weekend meal prep in a shared room.",
      listingType: "rent",
      category: "appliances",
      condition: "good",
      priceInr: 550,
      depositInr: 1500,
      rentalPeriod: "month",
      campus: "Engineering Quad",
      hostelBlock: "Hostel B (Banyan)",
      pickupSpot: "Hostel B Ground Lift",
      status: "available",
      imageUrl: "/images/items/mini-fridge.jpg",
      tags: ["fridge", "cooling", "appliance", "dorm"],
    },
    {
      ownerId: u2,
      title: "Classical Acoustic Guitar + Nylon Strings",
      description:
        "Warm spruce-top classical guitar kept in a dry room, freshly tuned. Great for hostel jam nights and music club auditions.",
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
      imageUrl: "/images/items/guitar.jpg",
      tags: ["guitar", "music", "acoustic", "hobby"],
    },
    {
      ownerId: u1,
      title: "Acer 11.6\" Compact Student Laptop (Study & Notes)",
      description:
        "Lightweight backup laptop for PDF reading, presentations, and C/Python lab assignments. Battery holds ~4 hours; charger included.",
      listingType: "sell",
      category: "electronics",
      condition: "good",
      priceInr: 8500,
      depositInr: 0,
      rentalPeriod: null,
      campus: "Engineering Quad",
      hostelBlock: "Hostel C (Maple)",
      pickupSpot: "Hostel C Reading Room",
      status: "available",
      imageUrl: "/images/items/student-laptop.jpg",
      tags: ["laptop", "acer", "coding", "notes"],
    },
    {
      ownerId: u2,
      title: "Ventilated Hostel Laundry Basket (Give Away)",
      description:
        "Sturdy lime-green ventilated laundry hamper with dual carry handles. Graduating this week—free pickup from Cedar Wing.",
      listingType: "free",
      category: "essentials",
      condition: "like_new",
      priceInr: 0,
      depositInr: 0,
      rentalPeriod: null,
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      pickupSpot: "Hostel A Laundry Area",
      status: "available",
      imageUrl: "/images/items/laundry-basket.jpg",
      tags: ["laundry", "basket", "dorm", "free"],
    },
    {
      ownerId: u3,
      title: "Heavy-Duty 3-Speed Metal Table Fan",
      description:
        "Quiet metal-blade desk fan that cools a hostel cubicle fast during summer exam weeks. Available for monthly or semester rent.",
      listingType: "rent",
      category: "appliances",
      condition: "good",
      priceInr: 150,
      depositInr: 350,
      rentalPeriod: "month",
      campus: "South Campus",
      hostelBlock: "Hostel E (Pine)",
      pickupSpot: "Hostel E Reception",
      status: "available",
      imageUrl: "/images/items/table-fan.jpg",
      tags: ["fan", "cooling", "summer", "rent"],
    },
    {
      ownerId: u1,
      title: "Pair of Badminton Rackets (Strung & Ready)",
      description:
        "Two lightweight badminton rackets with fresh grip tape for evening court matches behind Hostel B.",
      listingType: "sell",
      category: "sports",
      condition: "good",
      priceInr: 750,
      depositInr: 0,
      rentalPeriod: null,
      campus: "Engineering Quad",
      hostelBlock: "Hostel B (Banyan)",
      pickupSpot: "Hostel Badminton Court",
      status: "available",
      imageUrl: "/images/items/badminton.jpg",
      tags: ["badminton", "racket", "sports", "fitness"],
    },
    {
      ownerId: u2,
      title: "Philips Compact Steam Iron (Weekly/Monthly Rent)",
      description:
        "Clean non-stick soleplate steam iron—super handy before placement interviews, fests, and presentation days.",
      listingType: "rent",
      category: "appliances",
      condition: "like_new",
      priceInr: 100,
      depositInr: 250,
      rentalPeriod: "month",
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      pickupSpot: "Cedar Ground Reception",
      status: "available",
      imageUrl: "/images/items/steam-iron.jpg",
      tags: ["iron", "philips", "interview", "rent"],
    },
    {
      ownerId: u3,
      title: "Over-Ear Wired Studio Headphones (3.5mm Jack)",
      description:
        "Soft cushioned earcups that block hostel corridor chatter during late-night lectures and music sessions.",
      listingType: "sell",
      category: "electronics",
      condition: "good",
      priceInr: 950,
      depositInr: 0,
      rentalPeriod: null,
      campus: "East Residences",
      hostelBlock: "Grad Studios",
      pickupSpot: "Grad Studios Mailroom",
      status: "available",
      imageUrl: "/images/items/headphones.jpg",
      tags: ["headphones", "audio", "study", "wired"],
    },
    {
      ownerId: u1,
      title: "Insulated Sports Water Bottles (Set of 2)",
      description:
        "Leak-proof insulated gym & lecture bottles, thoroughly sanitized and barely used. Great for 8 AM classes and cycling.",
      listingType: "sell",
      category: "essentials",
      condition: "like_new",
      priceInr: 280,
      depositInr: 0,
      rentalPeriod: null,
      campus: "Engineering Quad",
      hostelBlock: "Hostel C (Maple)",
      pickupSpot: "Campus Gym Entrance",
      status: "available",
      imageUrl: "/images/items/water-bottle.jpg",
      tags: ["bottle", "gym", "insulated", "essentials"],
    },
    {
      ownerId: u2,
      title: "Web Dev Books & Sketchpad Study Kit",
      description:
        "JavaScript, PHP & design reference books plus unused colored pencils and spiral pad—passing the whole bundle to a first-year.",
      listingType: "free",
      category: "books",
      condition: "good",
      priceInr: 0,
      depositInr: 0,
      rentalPeriod: null,
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      pickupSpot: "CS Department Atrium",
      status: "available",
      imageUrl: "/images/items/coding-books-kit.jpg",
      tags: ["coding", "javascript", "books", "free"],
    },
  ];

  let listingsCreated = 0;

  for (const item of sampleListings) {
    const existingListing = await db.query<{ id: string }>(
      "SELECT id FROM listings WHERE title = $1 LIMIT 1",
      [item.title]
    );
    if (existingListing.rows.length > 0) {
      continue;
    }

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
    listingsCreated += 1;
  }

  return { usersCreated, listingsCreated };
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
