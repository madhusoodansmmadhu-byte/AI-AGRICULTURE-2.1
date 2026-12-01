import { FarmerStorageService } from '../backend/farmer/services/farmer-storage.service.js';
import { createAppServices } from '../backend/shared/services/app-services.js';

function parseArgs(argv) {
  const args = { farmerId: '', reset: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--farmerId' && argv[i + 1]) {
      args.farmerId = argv[i + 1].trim();
      i++;
    } else if (argv[i] === '--reset') {
      args.reset = true;
    }
  }
  return args;
}

async function main() {
  const { farmerId, reset } = parseArgs(process.argv.slice(2));
  if (!farmerId || !/^F\d{3}$/.test(farmerId)) {
    console.error('Usage: node scripts/seed-farmer-demo.js --farmerId F001 [--reset]');
    process.exitCode = 1;
    return;
  }

  const storage = new FarmerStorageService();
  const farmer = await storage.findFarmerById(farmerId);
  if (!farmer) {
    console.error(`Registered farmer ${farmerId} not found in data/farmer/farmers.json. Register first.`);
    process.exitCode = 1;
    return;
  }

  const { marketplace } = createAppServices({ storage });

  if (reset) {
    await marketplace.coordinated.run(async (state) => {
      state.listings = state.listings.filter((l) => !(l.farmerId === farmerId && l.demoSeeded));
      state.bids = state.bids.filter((b) => !(b.farmerId === farmerId && b.demoSeeded));
      state.transactions = state.transactions.filter((t) => !(t.farmerId === farmerId && t.demoSeeded));
      state.notifications = state.notifications.filter((n) => !(n.farmerId === farmerId && n.demoSeeded));
    });
    console.log(`Cleared seeded demo marketplace records for ${farmerId}.`);
    return;
  }

  const now = new Date().toISOString();
  const location = `${farmer.district}, ${farmer.state}`;

  const demoListings = [
    {
      listingId: `LST-DEMO-${farmerId}-TOMATO`,
      farmerId,
      vegetableId: 'tomato',
      initialQuantityKg: 100,
      availableQuantityKg: 100,
      soldQuantityKg: 0,
      qualityGrade: 'Grade A',
      minPricePerKg: 35,
      maxPricePerKg: 70,
      location,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      demo: true,
      demoSeeded: true,
    },
    {
      listingId: `LST-DEMO-${farmerId}-ONION`,
      farmerId,
      vegetableId: 'onion',
      initialQuantityKg: 250,
      availableQuantityKg: 250,
      soldQuantityKg: 0,
      qualityGrade: 'Grade B',
      minPricePerKg: 30,
      maxPricePerKg: 55,
      location,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      demo: true,
      demoSeeded: true,
    },
  ];

  const demoBids = [
    {
      bidId: `BID-DEMO-${farmerId}-1`,
      buyerId: 'BUY001',
      listingId: `LST-DEMO-${farmerId}-TOMATO`,
      farmerId,
      requestedQuantityKg: 40,
      offerPricePerKg: 52,
      totalOfferValue: 2080,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      demo: true,
      demoSeeded: true,
    },
    {
      bidId: `BID-DEMO-${farmerId}-2`,
      buyerId: 'BUY002',
      listingId: `LST-DEMO-${farmerId}-TOMATO`,
      farmerId,
      requestedQuantityKg: 30,
      offerPricePerKg: 62,
      totalOfferValue: 1860,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      demo: true,
      demoSeeded: true,
    },
    {
      bidId: `BID-DEMO-${farmerId}-3`,
      buyerId: 'BUY003',
      listingId: `LST-DEMO-${farmerId}-TOMATO`,
      farmerId,
      requestedQuantityKg: 50,
      offerPricePerKg: 45,
      totalOfferValue: 2250,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      demo: true,
      demoSeeded: true,
    },
  ];

  const demoNotification = {
    notificationId: `NTF-DEMO-${farmerId}-1`,
    farmerId,
    type: 'new_bid',
    relatedRecordId: `BID-DEMO-${farmerId}-1`,
    localizedMessageKey: 'farmer.notifications.msg_new_bid',
    vegetableId: 'tomato',
    createdAt: now,
    read: false,
    demo: true,
    demoSeeded: true,
  };

  await marketplace.coordinated.run(async (state) => {
    for (const listing of demoListings) {
      if (!state.listings.some((l) => l.listingId === listing.listingId)) {
        state.listings.push(listing);
      }
    }
    for (const bid of demoBids) {
      if (!state.bids.some((b) => b.bidId === bid.bidId)) {
        state.bids.push(bid);
      }
    }
    if (!state.notifications.some((n) => n.notificationId === demoNotification.notificationId)) {
      state.notifications.push(demoNotification);
    }
  });

  console.log(`Seeded idempotent demo listings, bids, and notifications for ${farmerId}.`);
}

await main();
