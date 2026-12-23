import { Server } from "@hocuspocus/server";
import { TiptapTransformer } from "@hocuspocus/transformer";
import * as Y from "yjs";

const SPRING_API_URL = process.env.SPRING_API_URL;
if (!SPRING_API_URL) throw new Error("Thiếu SPRING_API_URL trong .env");

const INTERNAL_SECRET = process.env.INTERNAL_SECRET;
if (!INTERNAL_SECRET) throw new Error("Thiếu INTERNAL_SECRET trong .env");

const PRESENCE_PREFIX = "assignment-presence:";
const WRITING_ATTEMPT_PREFIX = "writing-attempt:";

const TIPTAP_FIELD = "default";

function isPresenceRoom(documentName) {
    return documentName.startsWith(PRESENCE_PREFIX);
}

function isWritingAttemptRoom(documentName) {
    return documentName.startsWith(WRITING_ATTEMPT_PREFIX);
}

function writingAttemptDocumentUrl(documentName) {
    const attemptId = documentName.slice(WRITING_ATTEMPT_PREFIX.length);
    return `${SPRING_API_URL}/internal/writing-attempts/${attemptId}/document`;
}

const server = new Server({
    port: 1234,

    debounce: 2000,
    maxDebounce: 12000,

    async onConnect({ documentName }) {
        if (!isPresenceRoom(documentName) && !isWritingAttemptRoom(documentName)) {
            throw new Error(`Unknown document: ${documentName}`);
        }
    },

    async onLoadDocument({ documentName, document }) {
        if (!isWritingAttemptRoom(documentName)) {
            return document;
        }

        const response = await fetch(writingAttemptDocumentUrl(documentName), {
            headers: { "X-Internal-Token": INTERNAL_SECRET },
        });
        if (!response.ok) {
            throw new Error(`Load failed for ${documentName}: ${response.status}`);
        }

        const data = await response.json();
        if (data.ydocState) {
            Y.applyUpdate(document, Buffer.from(data.ydocState, "base64"));
        }

        return document;
    },

    async onStoreDocument({ documentName, document }) {
        if (!isWritingAttemptRoom(documentName)) {
            return;
        }

        const ydocState = Buffer.from(Y.encodeStateAsUpdate(document)).toString("base64");
        const content = JSON.stringify(TiptapTransformer.fromYdoc(document, TIPTAP_FIELD));

        const response = await fetch(writingAttemptDocumentUrl(documentName), {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "X-Internal-Token": INTERNAL_SECRET,
            },
            body: JSON.stringify({ ydocState, content }),
        });

        if (!response.ok) {
            console.error(`Store failed for ${documentName}: ${response.status}`);
        }
    },
});

server.listen();