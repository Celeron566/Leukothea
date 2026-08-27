/**
 * Utilities for zero-dependency streaming gzip compression and decompression
 * using standard Web Streams (CompressionStream / DecompressionStream).
 */

const GZIP_MAGIC_BYTE_0 = 0x1f;
const GZIP_MAGIC_BYTE_1 = 0x8b;

/**
 * Checks if binary data begins with the standard gzip magic header (0x1F, 0x8B).
 */
export const isGzip = (data: ArrayBufferView | ArrayBufferLike): boolean => {
	const bytes = ArrayBuffer.isView(data)
		? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
		: new Uint8Array(data);
	if (bytes.length < 2) {
		return false;
	}
	return bytes[0] === GZIP_MAGIC_BYTE_0 && bytes[1] === GZIP_MAGIC_BYTE_1;
};

/**
 * Compresses a UTF-8 text string into a gzip-compressed Uint8Array.
 */
export const compressGzip = async (text: string): Promise<Uint8Array> => {
	const encoded = new TextEncoder().encode(text);
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			controller.enqueue(encoded);
			controller.close();
		},
	}).pipeThrough(new CompressionStream('gzip'));

	const buffer = await new Response(stream).arrayBuffer();
	return new Uint8Array(buffer);
};

/**
 * Decompresses gzip binary bytes back into a UTF-8 string.
 */
export const decompressGzip = async (
	data: ArrayBufferView | ArrayBufferLike,
): Promise<string> => {
	const bytes = ArrayBuffer.isView(data)
		? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
		: new Uint8Array(data);
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			controller.enqueue(bytes);
			controller.close();
		},
	}).pipeThrough(new DecompressionStream('gzip'));

	return await new Response(stream).text();
};

/**
 * Transparently decodes a payload into a UTF-8 string.
 * - If string: returns as-is.
 * - If binary with gzip magic bytes: decompresses with gzip.
 * - If binary without gzip magic bytes: decodes as plain UTF-8 text.
 */
export const decodePayload = async (
	data: string | ArrayBufferView | ArrayBufferLike,
): Promise<string> => {
	if (typeof data === 'string') {
		return data;
	}
	const bytes = ArrayBuffer.isView(data)
		? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
		: new Uint8Array(data);
	if (isGzip(bytes)) {
		return await decompressGzip(bytes);
	}
	return new TextDecoder().decode(bytes);
};
