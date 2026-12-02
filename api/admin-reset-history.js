import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldPath, getFirestore } from 'firebase-admin/firestore';

const PAGE_SIZE = 400;
const RECENT_AUTH_SECONDS = 5 * 60;

function getServiceAccount() {
    const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;

    if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
        throw new Error('Firebase Admin credentials are not configured.');
    }

    return {
        projectId: FIREBASE_PROJECT_ID,
        clientEmail: FIREBASE_CLIENT_EMAIL,
        privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
}

function getAdminApp() {
    if (getApps().length > 0) {
        return getApps()[0];
    }

    return initializeApp({
        credential: cert(getServiceAccount()),
    });
}

function setCors(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
}

export default async function handler(req, res) {
    setCors(res);

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }

    try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
        if (!token) {
            return res.status(401).json({ error: 'Missing admin token' });
        }

        const app = getAdminApp();
        const adminAuth = getAuth(app);
        const adminDb = getFirestore(app);
        const decodedToken = await adminAuth.verifyIdToken(token);
        const adminUserDoc = await adminDb.collection('users').doc(decodedToken.uid).get();

        if (!adminUserDoc.exists || adminUserDoc.data()?.role !== 'admin') {
            return res.status(403).json({ error: 'Admin privileges required' });
        }

        const now = Math.floor(Date.now() / 1000);
        if (
            decodedToken.firebase?.sign_in_provider !== 'password' ||
            typeof decodedToken.auth_time !== 'number' ||
            now - decodedToken.auth_time > RECENT_AUTH_SECONDS ||
            decodedToken.auth_time > now + 30
        ) {
            return res.status(401).json({ error: 'Recent password verification required' });
        }

        const users = adminDb.collection('users');
        let lastDocument = null;
        let userProfilesUpdated = 0;

        while (true) {
            let query = users.orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
            if (lastDocument) {
                query = query.startAfter(lastDocument);
            }

            const page = await query.get();
            if (page.empty) break;

            const batch = adminDb.batch();
            for (const userDocument of page.docs) {
                batch.update(userDocument.ref, { history: [], booking: [] });
            }
            await batch.commit();

            userProfilesUpdated += page.size;
            if (page.size < PAGE_SIZE) break;
            lastDocument = page.docs[page.docs.length - 1];
        }

        return res.status(200).json({ success: true, userProfilesUpdated });
    } catch (error) {
        if (
            error?.code === 'auth/invalid-id-token' ||
            error?.code === 'auth/id-token-expired' ||
            error?.code === 'auth/argument-error'
        ) {
            return res.status(401).json({ error: 'Invalid or expired admin token' });
        }

        console.error('admin-reset-history error:', error);
        return res.status(500).json({ error: 'Failed to reset order and booking history' });
    }
}
