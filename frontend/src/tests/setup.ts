import '@testing-library/jest-dom/vitest';

if (typeof URL.createObjectURL !== 'function') {
  let seq = 0;
  URL.createObjectURL = () => `blob:mock-url-${++seq}`;
}

if (typeof URL.revokeObjectURL !== 'function') {
  URL.revokeObjectURL = () => {};
}

// Polyfill File.prototype.slice/arrayBuffer if needed in older JSDOM environments.
if (typeof Blob !== 'undefined' && typeof Blob.prototype.arrayBuffer !== 'function') {
  Blob.prototype.arrayBuffer = function () {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(this);
    });
  };
}
