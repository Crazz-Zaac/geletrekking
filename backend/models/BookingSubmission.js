const mongoose = require("mongoose");

const BOOKING_STATUSES = ["new", "replied", "deposit_paid", "confirmed", "completed"];

const bookingSubmissionSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    mobileWhatsapp: { type: String, trim: true },
    trekPackage: { type: String, required: true, trim: true },
    formLink: { type: mongoose.Schema.Types.ObjectId, ref: "BookingFormLink" },
    trekStartDate: { type: String, trim: true },
    trekEndDate: { type: String, trim: true },
    formData: { type: mongoose.Schema.Types.Mixed, required: true },
    pdf: {
      filename: { type: String, required: true },
      contentType: { type: String, default: "application/pdf" },
      // Removed by utils/bookingPdfRetention.js once the retention period has passed.
      data: { type: Buffer },
      purgedAt: { type: Date, default: null },
    },
    isRead: { type: Boolean, default: false },
    // Where the booking stands. No default on purpose: bookings saved before
    // this field existed have their status worked out in the controller.
    status: { type: String, enum: BOOKING_STATUSES },
    statusChangedAt: { type: Date, default: null },
    // Filled in by an admin once the trip is agreed, for the deposit sum.
    trip: {
      packageName: { type: String, trim: true, default: "" },
      packagePriceUsd: { type: Number, min: 0, default: null },
      people: { type: Number, min: 1, max: 50, default: null },
      depositPercent: { type: Number, min: 0, max: 100, default: null },
    },
    // The departure this booking belongs to (trek + start date), set by an
    // admin. Without it, the trek name and start date are matched instead.
    departure: {
      trek: { type: mongoose.Schema.Types.ObjectId, ref: "TrekPackage", default: null },
      startDate: { type: String, trim: true, default: "" },
    },
    // Post-trek Google review request (see utils/reviewRequests.js).
    // When the retention job removed this guest's form answers (see utils/bookingPdfRetention.js).
    formDataPurgedAt: { type: Date, default: null },
    reviewRequestStatus: { type: String, enum: ["pending", "sent", "skipped", "failed"], default: "pending" },
    reviewRequestSentAt: { type: Date, default: null },
    reviewRequestError: { type: String, default: "" },
    // Admin's edited wording for this booking; empty means the standard email.
    reviewRequestSubject: { type: String, default: "" },
    reviewRequestText: { type: String, default: "" },
    // Manual review requests for the other review sites (Google uses the fields above).
    siteReviewRequests: {
      tripadvisor: { sentAt: { type: Date, default: null }, error: { type: String, default: "" } },
      trustpilot: { sentAt: { type: Date, default: null }, error: { type: String, default: "" } },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("BookingSubmission", bookingSubmissionSchema);
module.exports.BOOKING_STATUSES = BOOKING_STATUSES;
