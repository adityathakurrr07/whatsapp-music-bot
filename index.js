const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');

async function startBot() {
    // Auth state manage karne ke liye
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');

    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true
    });

    sock.ev.on('creds.update', saveCreds);

    // Connection updates dekhne ke liye
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            qrcode.generate(qr, { small: true });
        }
        
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Connection closed. Reconnecting...', shouldReconnect);
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log('Bot WhatsApp se successfully connect ho gaya hai!');
        }
    });

    // Group Messages Read karna aur /play command detect karna
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;

        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;

        // Message text nikalna
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const remoteJid = msg.key.remoteJid;

        // Command: /play <song name>
        if (text.startsWith('/play')) {
            const songName = text.replace('/play', '').trim();

            if (!songName) {
                await sock.sendMessage(remoteJid, { text: '❌ Kripya gane ka naam bhi likhein! (Example: /play Kesariya)' });
                return;
            }

            // Group me confirmation message bhejna
            await sock.sendMessage(remoteJid, { 
                text: `🎵 *${songName}* dhoonda ja raha hai... Kripya thoda wait karein!` 
            });

            // Note: Song download karke audio format me bhejne ke liye 
            // Local machine par FFmpeg install hona zaroori hai.
        }
    });
}

startBot();
