"use client"
import { useState, useEffect } from "react";

export function ToggleTheme() {
    const [ theme, setTheme ] = useState<string>('dark');

    useEffect(()=> {
        const savedTheme = localStorage.getItem('theme');
        const systemDark = window.matchMedia("(prefers-color-scheme:dark)").matches;
        const initialTheme = savedTheme || (systemDark ? 'dark' : 'light'); 
        setTheme(initialTheme);
        document.documentElement.setAttribute("data-bs-theme", initialTheme );
        
    }, []);


    function toggleTheme() {
        const newTheme = theme === 'light' ? 'dark' : 'light';
        setTheme(newTheme);
        localStorage.setItem('theme', newTheme);
        document.documentElement.setAttribute("data-bs-theme", newTheme );
    }
 
    return (

        <>
            <a href="#" className="btn btn-secondary" onClick={()=>toggleTheme() }>
                <i className={`bi ${(theme === 'light' ? 'bi-moon':'bi-sun')}`}></i>
            </a>
        </>
    );
}