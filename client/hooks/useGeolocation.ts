"use client";

import { useCallback, useEffect, useState } from "react";

export interface BrowserCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

export type GeolocationStatus = "idle" | "requesting" | "success" | "error";

function getGeolocationErrorMessage(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "Location access was denied. Please allow location access in your browser settings and try again.";
    case error.POSITION_UNAVAILABLE:
      return "Your current location is unavailable. Check that location services are enabled and try again.";
    case error.TIMEOUT:
      return "The location request timed out. Please try again.";
    default:
      return "Unable to get your current location. Please try again.";
  }
}

export function useGeolocation({ auto = true }: { auto?: boolean } = {}) {
  const [status, setStatus] = useState<GeolocationStatus>("idle");
  const [coords, setCoords] = useState<BrowserCoordinates | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (!("geolocation" in navigator)) {
      setCoords(null);
      setStatus("error");
      setError(
        "Location access is not supported by this browser. Please use a browser with Geolocation support."
      );
      return;
    }

    setStatus("requesting");
    setError(null);
    setCoords(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          setStatus("error");
          setError(
            "Your browser returned an invalid location. Please try again."
          );
          return;
        }

        setCoords({
          latitude,
          longitude,
          accuracy: Number.isFinite(position.coords.accuracy)
            ? position.coords.accuracy
            : null,
        });
        setStatus("success");
      },
      (positionError) => {
        setCoords(null);
        setStatus("error");
        setError(getGeolocationErrorMessage(positionError));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }, []);

  useEffect(() => {
    if (!auto) {
      return;
    }

    const timer = window.setTimeout(() => {
      requestLocation();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [auto, requestLocation]);

  return {
    status,
    coords,
    error,
    requestLocation,
  };
}
