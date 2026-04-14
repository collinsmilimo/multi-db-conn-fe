"use client"

import { Button } from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import {
    Field,
    FieldDescription,
    FieldGroup,
    FieldLabel,
    FieldError,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { signUpSchema, type SignUpSchema } from "@/lib/validations/auth"
import { useSignUpMutation } from "@/redux/store/api/authApi"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"

const SignUp = () => {
    const router = useRouter()
    const [signUp, { isLoading }] = useSignUpMutation()

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<SignUpSchema>({
        resolver: zodResolver(signUpSchema),
    })

    const onSubmit = async (data: SignUpSchema) => {
        try {
            await signUp(data).unwrap()
            toast.success("Account created successfully")
            router.push("/sign-in")
        } catch (err: unknown) {
            const errorData = err as { data?: { detail?: { non_field_errors?: string[] } } };
            toast.error(errorData?.data?.detail?.non_field_errors?.[0] || "Failed to create account. Please try again.")
        }
    }

    return (
        <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
            <div className="w-full max-w-sm">
                <Card className="py-20">
                    <CardHeader>
                        <CardTitle className="font-bold text-2xl">Create an account</CardTitle>
                        <CardDescription>
                            Enter your information below to create your account
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit(onSubmit)}>
                            <FieldGroup>
                                <div className="grid grid-cols-2 gap-4">
                                    <Field>
                                        <FieldLabel htmlFor="first_name">First Name</FieldLabel>
                                        <Input id="first_name" placeholder="John" {...register("first_name")} />
                                        <FieldError errors={[errors.first_name]} />
                                    </Field>
                                    <Field>
                                        <FieldLabel htmlFor="last_name">Last Name</FieldLabel>
                                        <Input id="last_name" placeholder="Doe" {...register("last_name")} />
                                        <FieldError errors={[errors.last_name]} />
                                    </Field>
                                </div>
                                <Field>
                                    <FieldLabel htmlFor="username">Username</FieldLabel>
                                    <Input id="username" placeholder="johndoe" {...register("username")} />
                                    <FieldError errors={[errors.username]} />
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor="email">Email</FieldLabel>
                                    <Input
                                        id="email"
                                        type="email"
                                        placeholder="m@example.com"
                                        {...register("email")}
                                    />
                                    <FieldError errors={[errors.email]} />
                                    <FieldDescription>
                                        We&apos;ll use this to contact you.
                                    </FieldDescription>
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor="password">Password</FieldLabel>
                                    <Input id="password" type="password" {...register("password")} />
                                    <FieldError errors={[errors.password]} />
                                    <FieldDescription>
                                        Must be at least 8 characters long.
                                    </FieldDescription>
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor="password_confirm">
                                        Confirm Password
                                    </FieldLabel>
                                    <Input id="password_confirm" type="password" {...register("password_confirm")} />
                                    <FieldError errors={[errors.password_confirm]} />
                                </Field>
                                <FieldGroup>
                                    <Field>
                                        <Button type="submit" disabled={isLoading}>
                                            {isLoading ? "Creating Account..." : "Create Account"}
                                        </Button>
                                        <FieldDescription className="px-6 text-center text-xs">
                                            Already have an account? <Link href="/sign-in" className="underline underline-offset-4 hover:text-primary">Sign in</Link>
                                        </FieldDescription>
                                    </Field>
                                </FieldGroup>
                            </FieldGroup>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}

export default SignUp