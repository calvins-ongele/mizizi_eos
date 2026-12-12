// components/AuthSync.tsx
'use client'
import { useEffect } from "react"
export function AuthSync() {
    useEffect(()=> {
        const authChannel = new BroadcastChannel('auth_channel');
        authChannel.onmessage = (event) => {
            if (event.data === 'LOGOUT') {
                window.location.href = '/';
            }
        };
        return () => {
            authChannel.close();
        };
    }, []);

    return null;
}