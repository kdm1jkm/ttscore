# Implementation Plan: 경기방 흐름 통일

## Summary

생성 프리셋과 인원수 기반 분기를 삭제하고 일반 경로를 유지한다.

## Technical Context

TypeScript, Node 24 이상, pnpm 11.7.0, React, Zod, node:test. 기존 SQLite 데이터와 실시간 메시지는 그대로 사용한다.

## Constitution Check

설계 전후 모두 AGENTS.md의 계층 경계와 최소 UI 원칙을 준수한다. 별도 헌법 조항은 없다.

## Project Structure

- [명세](spec.md), [조사](research.md), [모델](data-model.md), [계약](contracts/rooms.md), [검증](quickstart.md)
- packages/protocol과 apps/api에서 생성 분기 삭제. apps/realtime은 테스트만 수정. apps/web의 홈과 경기방에서 일반 흐름만 유지한다.
