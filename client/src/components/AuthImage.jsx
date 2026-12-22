import React, { useEffect, useState } from 'react';
import { UsersRound } from 'lucide-react';

export default function AuthImage({ src, token, alt, className = '', fallback = null }) {
  const [blobUrl, setBlobUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src || !token) {
      setBlobUrl('');
      setFailed(false);
      return;
    }

    let cancelled = false;
    let currentObjectUrl = '';
    setFailed(false);

    fetch(src, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    })
      .then((res) => {
        if (!res.ok) throw new Error('Image unavailable');
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        currentObjectUrl = URL.createObjectURL(blob);
        setBlobUrl(currentObjectUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setBlobUrl('');
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
      if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl);
      }
    };
  }, [src, token]);

  if (failed || !blobUrl) {
    return fallback || (
      <div className={`auth-img-fallback ${className}`}>
        <UsersRound size={22} />
      </div>
    );
  }

  return <img src={blobUrl} alt={alt} className={className} />;
}
