"use client";

import { ToastContainer } from "react-toastify";

export function ToastProvider() {
  return <ToastContainer position="top-right" style={{ top: "5rem", right: "1.25rem" }} autoClose={5000} newestOnTop theme="dark" closeOnClick pauseOnFocusLoss draggable pauseOnHover toastClassName="app-toast" />;
}
