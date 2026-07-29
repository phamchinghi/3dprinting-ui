import { rawFetch, api } from './client';

// Mirrors com.tuni3d.module.review.dto.ReviewResponse
export interface ApiReview {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

// Mirrors com.tuni3d.module.review.dto.MyReviewStatusResponse
export interface MyReviewStatus {
  hasPurchased: boolean;
  review: ApiReview | null;
}

export interface ReviewRequestBody {
  rating: number;
  comment?: string;
}

// Mirrors com.tuni3d.common.response.PageResponse<T>
export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

const buildQs = (params: Record<string, string | number | undefined | null>) => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
};

export const reviewApi = {
  // Public — không cần token
  list: (slug: string, page = 1, size = 20) =>
    rawFetch<PageResponse<ApiReview>>(`/api/products/${encodeURIComponent(slug)}/reviews${buildQs({ page, size })}`),

  // Yêu cầu đăng nhập — trả hasPurchased + review hiện có (null nếu chưa đánh giá)
  myStatus: (slug: string) =>
    api.get<MyReviewStatus>(`/api/products/${encodeURIComponent(slug)}/reviews/me`),

  // 403 nếu chưa mua (đơn DELIVERED), 409 nếu đã đánh giá rồi
  create: (slug: string, body: ReviewRequestBody) =>
    api.post<ApiReview>(`/api/products/${encodeURIComponent(slug)}/reviews`, body),

  update: (slug: string, body: ReviewRequestBody) =>
    api.put<ApiReview>(`/api/products/${encodeURIComponent(slug)}/reviews/me`, body),

  delete: (slug: string) =>
    api.delete<null>(`/api/products/${encodeURIComponent(slug)}/reviews/me`),
};
