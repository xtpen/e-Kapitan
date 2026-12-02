import { describe, expect, it } from 'vitest';
import { fileNameOf, isImagePath, safeFileName, uploadFolder } from './uploads';

describe('uploads: names and folders', () => {
  it('makes file names safe for storage but still readable', () => {
    expect(safeFileName('My ID (1).JPG')).toBe('my-id-1.jpg');
    expect(safeFileName('Kasulatan ng Pagkakasundô.pdf')).toBe('kasulatan-ng-pagkakasundo.pdf');
    expect(safeFileName('../../etc/passwd')).toBe('passwd');
    expect(safeFileName('C:\\Users\\me\\photo.png')).toBe('photo.png');
    expect(safeFileName('.docx')).toBe('docx');
  });

  it('puts a signed-in person’s file in their own folder, by kind and request', () => {
    expect(uploadFolder('u1', 'prints', 'p1')).toBe('u1/prints/p1');
    expect(uploadFolder('u1', 'reports')).toBe('u1/reports');
  });

  it('puts a guest’s photo in a fresh guest folder', () => {
    const a = uploadFolder(null, 'reports');
    const b = uploadFolder(null, 'reports');
    expect(a).toMatch(/^guest\/[0-9a-f-]{36}$/);
    expect(a).not.toBe(b);
  });

  it('shows staff the original-looking name and knows photos from documents', () => {
    expect(fileNameOf('u1/prints/p1/lq3k9-module-1.pdf')).toBe('module-1.pdf');
    expect(isImagePath('u1/requests/r1/abc-id.jpeg')).toBe(true);
    expect(isImagePath('u1/prints/p1/abc-module.pdf')).toBe(false);
  });
});
