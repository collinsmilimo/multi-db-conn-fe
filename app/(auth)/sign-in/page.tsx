"use client"

import { cn } from "@/lib/utils"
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
import { signInSchema, type SignInSchema } from "@/lib/validations/auth"
import { useSignInMutation } from "@/redux/store/api/authApi"
import { useAppDispatch } from "@/redux/hooks/redux"
import { setCredentials } from "@/redux/store/slices/authSlice"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"

const SignIn = () => {
    const dispatch = useAppDispatch()
    const router = useRouter()
    const [signIn, { isLoading }] = useSignInMutation()

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<SignInSchema>({
        resolver: zodResolver(signInSchema),
    })

    const onSubmit = async (data: SignInSchema) => {
        try {
            const result = await signIn(data).unwrap()
            dispatch(setCredentials(result))
            toast.success("Login successful")
            router.push("/")
        } catch (err: unknown) {
            const errorData = err as { data?: { detail?: { non_field_errors?: string[] } } };
            toast.error(errorData?.data?.detail?.non_field_errors?.[0] || "Failed to sign in. Please check your credentials.")
        }
    }

    return (
        <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
            <div className="w-full max-w-sm">
                <div className={cn("flex flex-col gap-6")}>
                    <Card className="py-20">
                        <CardHeader>
                            <CardTitle className="font-bold text-2xl">Login to your account</CardTitle>
                            <CardDescription>
                                Enter your credentials below to login to your account
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit(onSubmit)}>
                                <FieldGroup>
                                    <Field>
                                        <FieldLabel htmlFor="username">Username</FieldLabel>
                                        <Input
                                            id="username"
                                            placeholder="johndoe"
                                            {...register("username")}
                                        />
                                        <FieldError errors={[errors.username]} />
                                    </Field>
                                    <Field>
                                        <div className="flex items-center">
                                            <FieldLabel htmlFor="password">Password</FieldLabel>
                                            <Link
                                                href="#"
                                                className="ml-auto inline-block text-xs underline-offset-4 hover:underline"
                                            >
                                                Forgot your password?
                                            </Link>
                                        </div>
                                        <Input
                                            id="password"
                                            type="password"
                                            {...register("password")}
                                        />
                                        <FieldError errors={[errors.password]} />
                                    </Field>
                                    <Field>
                                        <Button type="submit" disabled={isLoading}>
                                            {isLoading ? "Logging in..." : "Login"}
                                        </Button>

                                        <FieldDescription className="text-center text-xs">
                                            Don&apos;t have an account? <Link href="/sign-up" className="underline underline-offset-4 hover:text-primary">Sign up</Link>
                                        </FieldDescription>
                                    </Field>
                                </FieldGroup>
                            </form>
                        </CardContent>
                    </Card>
                </div>

            </div>
        </div>
    )
}

export default SignIn
