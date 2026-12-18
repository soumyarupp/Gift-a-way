import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import wishlistService from '../services/wishlist.service.js';

export const addWishlistItem = asyncHandler(async (req, res) => {
  const result = await wishlistService.addItem(req.params.eventId, req.user.userId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Wishlist item added',
    data: result
  });
});

export const getMyWishlist = asyncHandler(async (req, res) => {
  const wishlist = await wishlistService.getMyWishlist(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Wishlist retrieved',
    data: wishlist
  });
});

export const updateWishlistItem = asyncHandler(async (req, res) => {
  const updated = await wishlistService.updateItem(
    req.params.eventId,
    req.user.userId,
    req.params.itemId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Wishlist item updated',
    data: updated
  });
});

export const deleteWishlistItem = asyncHandler(async (req, res) => {
  const updated = await wishlistService.deleteItem(
    req.params.eventId,
    req.user.userId,
    req.params.itemId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Wishlist item deleted',
    data: updated
  });
});

export const getRecipientWishlist = asyncHandler(async (req, res) => {
  const result = await wishlistService.getRecipientWishlist(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Assigned recipient wishlist retrieved',
    data: result
  });
});
