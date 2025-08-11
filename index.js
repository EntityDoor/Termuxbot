const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');

const token = '8408501040:AAFkMl5GDh16hcuk1BqF0OuHQvsqxqd2HMo';
const adminId =1290788684 ;

const bot = new TelegramBot(token, { polling: true });

let users = {};
if (fs.existsSync('users.json')) {
  users = JSON.parse(fs.readFileSync('users.json'));
}

function saveData() {
  fs.writeFileSync('users.json', JSON.stringify(users, null, 2));
}

function getUser(id) {
  if (!users[id]) {
    users[id] = {
      balance: 0,
      lastClaim: 0,
      ptcCooldown: 0,
      registered: false,
      referrer: null,
      earnedOnce: false,
      ptcHistory: []
    };
    saveData();
  }
  return users[id];
}

const rateLimits = {};
function isRateLimited(userId, command, cooldownMs) {
  const now = Date.now();
  if (!rateLimits[userId]) rateLimits[userId] = {};
  if (!rateLimits[userId][command]) {
    rateLimits[userId][command] = now;
    return false;
  }
  const last = rateLimits[userId][command];
  if (now - last < cooldownMs) return true;
  rateLimits[userId][command] = now;
  return false;
}

// 🟢 /start with referral
bot.onText(/\/start(?: (.+))?/, (msg, match) => {
  const referrerId = match[1];
  const userId = msg.chat.id;
  const user = getUser(userId);

  if (!user.registered) {
    user.registered = true;
    if (referrerId && referrerId !== String(userId)) {
      user.referrer = referrerId;
    }
    saveData();
  }

  bot.sendMessage(userId,
    `👋 Welcome to ENTITY Faucet Bot!\nCommands:\n/earn — Claim 10 tokens/hour\n/balance — Check balance\n/withdraw — Request withdrawal\n/deposit — Send tokens\n/ptc — Earn by clicking ads\n/ptcstatus — Check next ad time\n/help — Get command list\n/refund — Request refund\n/pricing — View ad pricing\n/buyad — Purchase ad\n/about — Learn about EntityDoor\n/refer — Get your referral link`
  );
});

// 💰 /earn
bot.onText(/\/earn/, (msg) => {
  const user = getUser(msg.chat.id);
  const now = Date.now();

  if (isRateLimited(msg.chat.id, 'earn', 5000)) {
    bot.sendMessage(msg.chat.id, `⚠️ Too fast. Try again in a few seconds.`);
    return;
  }

  if (now - user.lastClaim < 3600000) {
    const mins = Math.ceil((3600000 - (now - user.lastClaim)) / 60000);
    bot.sendMessage(msg.chat.id, `⏳ Wait ${mins} more minutes to earn again.`);
    return;
  }

  user.balance += 10;
  user.lastClaim = now;

  if (user.referrer && !user.earnedOnce) {
    const refUser = getUser(user.referrer);
    refUser.balance += 40;
    bot.sendMessage(user.referrer, `🎁 You earned 40 ENTITY for referring ${msg.chat.id}`);
    user.earnedOnce = true;
  }

  saveData();
  bot.sendMessage(msg.chat.id, `🎉 You earned 10 ENTITY!\nBalance: ${user.balance}`);
});

// 📊 /balance
bot.onText(/\/balance/, (msg) => {
  bot.sendMessage(msg.chat.id, `💼 Your balance: ${getUser(msg.chat.id).balance} ENTITY`);
});

// 💸 /withdraw
bot.onText(/\/withdraw/, (msg) => {
  const user = getUser(msg.chat.id);
  if (user.balance < 500) {
    bot.sendMessage(msg.chat.id, `🚫 Minimum 500 ENTITY required.\nBalance: ${user.balance}`);
  } else {
    bot.sendMessage(msg.chat.id, `💸 Withdrawal request received.\nPlease contact admin manually.`);
  }
});

// 🧾 /pricing — USD-based ad plans
bot.onText(/\/pricing/, (msg) => {
  const pricingTable = `
📊 ENTITYDOOR Ad Pricing (USD):

🕒 Duration     | 💰 Cost
────────────────|────────────
1 Day           | $0.02
3 Days          | $0.05
7 Days          | $0.1
14 Days         | $0.2
30 Days         | $0.4
6 Months        | $2
Lifetime        | $200.00

✨ Elite Placement | +$20.00 (purchase above $10)

📌 Notes:
• Use /buyad to see payment options
• Use /addptc link|reward|expiry_days as admin
• Ads expire automatically
• Users earn ENTITY after 10s wait
`;

  bot.sendMessage(msg.chat.id, pricingTable);
});

// 🛒 /buyad — Show crypto payment options
bot.onText(/\/buyad/, (msg) => {
  const paymentInfo = `
💸 To purchase an ad, send payment to one of the following addresses:

USDT (TRC20): TWNWwTn2VMnXKNtsjNsYuYmmqXF6woUjpg  
DOGE: DMXGXyatz3BcXJsMbwP8ooXJD7K9qZW7E1  
BTC: 12tWA3hpcp3JQn11LG3vP6r66thnQf5jeA  
ETH: 0x69ca2C52d55e515110Ca911365F85D9Cb16b7416  
SOL: DpGwVtJ4QuM7CDTfXMANjbSxJfxqY3aViXsPh8HfyPg3  
TRX: TT4mucsnhgdxquMURChNdBMEpR8xgCSnKb  
AVAX: 0xdFcb0E826acD8518333d011ec3AEaa7af62cc4a3  
LTC: ltc1qvm98he6kdg0ephh4vj888n6y37qka6sj7f2nrx  
BNB: 0x114564842630F296B9394297e48Ef8D45e762D81  
TON: UQAG0wSEUfkcP4-4IN6qZ6nxG_ndJc_8zR_AQKxb1uDArA1M  
PEPE: 0xdFcb0E826acD8518333d011ec3AEaa7af62cc4a3  
POLYGON: 0xdFcb0E826acD8518333d011ec3AEaa7af62cc4a3  
CARDANO: addr1qxhj5s83mt32akpjtdczzdzz2ga9cp8glu0df0lnm6e5zu4nejzqlk6hu3cs6eyj0cheschs66c7rxq3qykpv5lj8yyqfxtt76

📩 After payment, contact admin with:
• Transaction screenshot
• Ad link
• Reward per view
• Duration (days)
• Elite upgrade (optional)
`;

  bot.sendMessage(msg.chat.id, paymentInfo);
});
// 📎 /ptc — View ad with 24h cooldown
bot.onText(/\/ptc/, (msg) => {
  const user = getUser(msg.chat.id);
  const now = Date.now();

  if (now - user.ptcCooldown < 86400000) {
    const hoursLeft = Math.ceil((86400000 - (now - user.ptcCooldown)) / 3600000);
    bot.sendMessage(msg.chat.id, `⏳ You can view the next ad in ${hoursLeft} hour(s).`);
    return;
  }

  let ads = [];
  if (fs.existsSync('ads.json')) {
    ads = JSON.parse(fs.readFileSync('ads.json'));
    ads = ads.filter(ad => ad.expiresAt > now);
  }

  if (ads.length === 0) {
    bot.sendMessage(msg.chat.id, `🚫 No active ads right now.`);
    return;
  }

  const ad = ads[Math.floor(Math.random() * ads.length)];
  user.ptcCooldown = now;
  user.ptcHistory.push({ adId: ad.id || 'unknown', time: now });
  saveData();

  bot.sendMessage(msg.chat.id, `📎 Click this ad and wait 10 seconds:\n${ad.link}`);

  setTimeout(() => {
    user.balance += ad.reward;
    saveData();
    bot.sendMessage(msg.chat.id, `🎉 You earned ${ad.reward} ENTITY!\nBalance: ${user.balance}\nCome back after 24 hours for the next ad.`);
  }, 10000);
});

// 🕒 /ptcstatus — Check cooldown
bot.onText(/\/ptcstatus/, (msg) => {
  const user = getUser(msg.chat.id);
  const now = Date.now();

  if (!user.ptcCooldown || now - user.ptcCooldown >= 86400000) {
    bot.sendMessage(msg.chat.id, `✅ You can view a PTC ad now! Use /ptc`);
  } else {
    const nextTime = new Date(user.ptcCooldown + 86400000);
    const hoursLeft = Math.ceil((nextTime - now) / 3600000);
    bot.sendMessage(msg.chat.id, `⏳ Next ad available in ${hoursLeft} hour(s).\n🕒 At: ${nextTime.toLocaleString()}`);
  }
});

// 🛠 /addptc — Admin-only ad creation
bot.onText(/\/addptc (.+)/, (msg, match) => {
  if (msg.chat.id !== adminId) return;

  const args = match[1].split('|');
  if (args.length !== 3) {
    bot.sendMessage(adminId, `❌ Format: /addptc link|reward|expiry_in_days`);
    return;
  }

  const [link, rewardStr, expiryStr] = args;
  const reward = parseInt(rewardStr);
  const expiresInDays = parseInt(expiryStr);

  if (isNaN(reward) || isNaN(expiresInDays)) {
    bot.sendMessage(adminId, `❌ Invalid reward or expiry.`);
    return;
  }

  const ad = {
    id: Date.now(),
    link,
    reward,
    expiresAt: Date.now() + expiresInDays * 86400000
  };

  let ads = [];
  if (fs.existsSync('ads.json')) {
    ads = JSON.parse(fs.readFileSync('ads.json'));
  }
  ads.push(ad);
  fs.writeFileSync('ads.json', JSON.stringify(ads, null, 2));

  bot.sendMessage(adminId, `✅ Ad added:\nLink: ${link}\nReward: ${reward}\nExpires in: ${expiryStr} day(s)`);
});

// 🔗 /refer — Referral link
bot.onText(/\/refer/, (msg) => {
  bot.sendMessage(msg.chat.id, `🔗 Your referral link:\nhttps://t.me/Entitydoor_faucetBot?start=${msg.chat.id}`);
});

// 🧠 /about
bot.onText(/\/about/, (msg) => {
  bot.sendMessage(msg.chat.id, `👁️‍🗨️ EntityDoor is a mysterious faucet bot rewarding users with ENTITY tokens.\nEarn hourly, refer friends, and explore creepy ads.\nBuilt with love and paranoia.`);
});

// 📖 /help
bot.onText(/\/help/, (msg) => {
  bot.sendMessage(msg.chat.id, `📖 Commands:\n/start — Begin\n/earn — Claim hourly\n/balance — Check balance\n/withdraw — Request withdrawal\n/deposit — Send tokens\n/ptc — View ads\n/ptcstatus — Ad cooldown\n/refer — Referral link\n/pricing — Ad pricing\n/buyad — Payment info\n/about — Bot info`);
});
