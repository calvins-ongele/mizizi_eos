import { StylesConfig } from "react-select";

export const bootstrapSelectStyles: StylesConfig<any, boolean> = {
    control: (base, state) => ({
        ...base,
        backgroundColor: "var(--bs-body-bg)", 
        borderColor: state.isFocused ? "var(--bs-primary)" : "var(--bs-border-color)",
        boxShadow: state.isFocused ? "0 0 0 0.2rem var(--bs-primary)" : "none",
        "&:hover": {
            borderColor: state.isFocused ? "var(--bs-primary)" : "var(--bs-border-color)",
        },
        minHeight: "38px", 
    }),
    menu: (base) => ({
        ...base,
        backgroundColor: "var(--bs-body-bg)", 
        border:"1px solid var(--bs-border-color)",
        zIndex:1055,
    }),
    option: (base, state) => ({
        ...base,
        backgroundColor: state.isSelected ? "var(--bs-primary)" : state.isFocused ? "var(--bs-tertiary-bg)":"transparent",
        color: state.isSelected ? "#fff" : "var(--bs-body-color)",
        "&:active": {
            backgroundColor:"var(--bs-primary)",
            color: '#fff',
        },
    }),
    singleValue: (base) => ({
        ...base,
        color: "var(--bs-body-color)",
    }),
    placeholder: (base) => ({
        ...base,
        color: "var(--bs-secondary-color)",
    }),
    input: (base) => ({
        ...base,
        color: "var(--bs-body-color)",
    }),
    multiValue: (base) => ({
        ...base,
        backgroundColor: "var(--bs-secondary-bg)",
        color: "#fff",
    }),
    multiValueLabel: (base) => ({
        ...base,
        color: "var(--bs-body-color)",
    }),
    multiValueRemove: (base) => ({
        ...base,
        color: "var(--bs-body-color)",
        "&:hover": {
            backgroundColor: "var(--bs-danger)",
            color: "#fff",
        },
    }),
};