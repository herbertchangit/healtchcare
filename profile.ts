import { z } from "zod";

export const bloodGroups = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;
export const sexes = [
  "Female",
  "Male",
  "Intersex",
  "Other",
  "Prefer not to say",
] as const;
export const profileSchema = z.strictObject({
  bioName: z.string().trim().max(120),
  dob: z.union([
    z.literal(""),
    z.iso
      .date()
      .refine(
        (date) =>
          date >= "0001-01-01" &&
          date <=
            new Date(Date.now() + 14 * 3600000).toISOString().slice(0, 10),
      ),
  ]),
  nric: z.string().trim().max(40),
  sex: z.enum(["", ...sexes]),
  bloodGroup: z.enum(["", ...bloodGroups, "Unknown", "Other"]),
  otherBloodGroup: z.string().trim().max(60),
});
export type ProfileData = z.infer<typeof profileSchema>;
export const emptyProfile: ProfileData = {
  bioName: "",
  dob: "",
  nric: "",
  sex: "",
  bloodGroup: "",
  otherBloodGroup: "",
};

export function ageOn(dob: string, today: string) {
  if (!dob || dob > today || !z.iso.date().safeParse(dob).success)
    return undefined;
  return (
    Number(today.slice(0, 4)) -
    Number(dob.slice(0, 4)) -
    Number(today.slice(5) < dob.slice(5))
  );
}
