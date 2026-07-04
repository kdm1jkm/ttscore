import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requestOriginFromHeaders } from "@/server/request-origin";
import { loadRoomSnapshot } from "@/server/rooms";
import { RoomClient, type RoomViewMode } from "./room-client";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ roomCode: string }>;
}): Promise<Metadata> {
  const { roomCode } = await params;
  const origin = requestOriginFromHeaders(await headers());
  const snapshot = await loadRoomSnapshot(roomCode, origin);

  if (!snapshot) {
    return {
      title: "경기방을 찾을 수 없습니다 | TTScore",
      robots: { index: false, follow: false },
    };
  }

  const title = `${snapshot.room.name} | TTScore`;
  const description = `${snapshot.members.length}명 참가 중인 탁구 경기방입니다. 링크로 현황과 결과를 함께 확인하세요.`;

  return {
    title,
    description,
    alternates: {
      canonical: snapshot.room.shareUrl,
    },
    openGraph: {
      title,
      description,
      url: snapshot.room.shareUrl,
      siteName: "TTScore",
      locale: "ko_KR",
      type: "website",
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export default async function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomCode: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const { roomCode } = await params;
  const view = (await searchParams).view;
  const snapshot = await loadRoomSnapshot(
    roomCode,
    requestOriginFromHeaders(await headers()),
  );

  if (!snapshot) {
    redirect("/");
  }

  const viewMode = readRoomViewMode(view);

  return <RoomClient initialSnapshot={snapshot} viewMode={viewMode} />;
}

function readRoomViewMode(view: string | string[] | undefined): RoomViewMode {
  const value = Array.isArray(view) ? view[0] : view;

  if (value === "status" || value === "matrix") {
    return "matrix";
  }

  if (value === "summary" || value === "matches") {
    return value;
  }

  return "default";
}
