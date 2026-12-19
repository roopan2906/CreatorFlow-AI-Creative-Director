declare global {
  namespace Express {
    interface Request {
      guestId: string;
    }
  }
}

export {};
