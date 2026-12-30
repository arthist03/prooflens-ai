import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ScanPage } from '../pages/ScanPage';

function makePngFile(name = 'receipt.png'): File {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  return new File([bytes], name, { type: 'image/png' });
}

function makeFakePngFile(name = 'malware.png'): File {
  const bytes = new TextEncoder().encode('MZ_NOT_A_PNG');
  return new File([bytes], name, { type: 'image/png' });
}

describe('ScanPage upload, preview, rotate, and offline workflows', () => {
  it('handles partial batch upload: accepts valid PNG, rejects disguised file, and rotates/removes cleanly', async () => {
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
    render(
      <MemoryRouter>
        <ScanPage />
      </MemoryRouter>,
    );

    const input = screen.getByLabelText(/choose receipt, invoice, or pdf files/i);
    fireEvent.change(input, {
      target: { files: [makePngFile('lunch.png'), makeFakePngFile('bad.png')] },
    });

    await waitFor(() => {
      expect(screen.getByText('Loaded documents (1)')).toBeInTheDocument();
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/bad\.png is not a supported/i);
    expect(screen.getByAltText('Preview of lunch.png')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /run ocr/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /compare original vs cv/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /rotate right 90 degrees/i }));
    expect(screen.getByText(/· 90 deg/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /remove lunch\.png/i }));
    expect(screen.getByText('No documents loaded yet')).toBeInTheDocument();
    expect(revokeSpy).toHaveBeenCalled();
    revokeSpy.mockRestore();
  });

  it('supports drag-and-drop PDF upload and offline status indicator', async () => {
    render(
      <MemoryRouter>
        <ScanPage />
      </MemoryRouter>,
    );

    const pdfBytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj');
    const pdfFile = new File([pdfBytes], 'invoice.pdf', { type: 'application/pdf' });
    const dropzone = screen.getByRole('region', { name: /upload documents dropzone/i });

    fireEvent.drop(dropzone, {
      dataTransfer: { files: [pdfFile] },
    });

    await waitFor(() => {
      expect(screen.getByText('Loaded documents (1)')).toBeInTheDocument();
    });
    expect(screen.getByText(/PDF signature verified locally/i)).toBeInTheDocument();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode active/i)).toBeInTheDocument();
  });
});
