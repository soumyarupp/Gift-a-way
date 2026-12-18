import express from 'express';
import * as wishlistController from '../controllers/wishlist.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import validate from '../middleware/validation.middleware.js';
import { addWishlistItemSchema, updateWishlistItemSchema } from '../validators/wishlist.validator.js';

const router = express.Router({ mergeParams: true });

router.use(authenticate);

router.post('/wishlist/items', validate(addWishlistItemSchema), wishlistController.addWishlistItem);
router.get('/wishlist/me', wishlistController.getMyWishlist);
router.patch('/wishlist/items/:itemId', validate(updateWishlistItemSchema), wishlistController.updateWishlistItem);
router.delete('/wishlist/items/:itemId', wishlistController.deleteWishlistItem);
router.get('/recipient/wishlist', wishlistController.getRecipientWishlist);

export default router;
